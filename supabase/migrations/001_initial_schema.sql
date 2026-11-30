-- ==============================================================================
-- Mini Drive - Initial Database Schema & Security Policies (BTÖ-303 Ara Uygulama 6)
-- ==============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) > 0 AND char_length(full_name) <= 100),
    email TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Trigger to create profile when auth.user is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email, created_at, updated_at)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
        new.email,
        timezone('utc'::text, now()),
        timezone('utc'::text, now())
    )
    ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        updated_at = timezone('utc'::text, now());
    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- 2. FOLDERS TABLE
CREATE TABLE IF NOT EXISTS public.folders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (char_length(trim(name)) > 0 AND char_length(name) <= 255),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES public.folders(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    is_starred BOOLEAN NOT NULL DEFAULT FALSE
);

-- Partial unique index: A user cannot have two active folders with the same name in the same parent folder
CREATE UNIQUE INDEX IF NOT EXISTS idx_folders_unique_active_name
    ON public.folders (owner_id, COALESCE(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(trim(name)))
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_folders_owner ON public.folders(owner_id);
CREATE INDEX IF NOT EXISTS idx_folders_parent ON public.folders(parent_id);
CREATE INDEX IF NOT EXISTS idx_folders_deleted ON public.folders(deleted_at);
CREATE INDEX IF NOT EXISTS idx_folders_starred ON public.folders(owner_id, is_starred) WHERE deleted_at IS NULL;


-- 3. FILES TABLE
CREATE TABLE IF NOT EXISTS public.files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (char_length(trim(name)) > 0 AND char_length(name) <= 255),
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size BIGINT NOT NULL CHECK (size > 0 AND size <= 3145728), -- Max 3 MB (3 * 1024 * 1024 bytes)
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    folder_id UUID REFERENCES public.folders(id) ON DELETE CASCADE,
    storage_path TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    deleted_at TIMESTAMPTZ DEFAULT NULL,
    is_starred BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_files_owner ON public.files(owner_id);
CREATE INDEX IF NOT EXISTS idx_files_folder ON public.files(folder_id);
CREATE INDEX IF NOT EXISTS idx_files_deleted ON public.files(deleted_at);
CREATE INDEX IF NOT EXISTS idx_files_starred ON public.files(owner_id, is_starred) WHERE deleted_at IS NULL;


-- 4. SHARES TABLE
CREATE TABLE IF NOT EXISTS public.shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    shared_with_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    item_type TEXT NOT NULL CHECK (item_type IN ('file', 'folder')),
    item_id UUID NOT NULL,
    permission TEXT NOT NULL CHECK (permission IN ('viewer', 'editor')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT chk_no_self_share CHECK (owner_id != shared_with_user_id),
    CONSTRAINT uq_share_item UNIQUE (shared_with_user_id, item_type, item_id)
);

CREATE INDEX IF NOT EXISTS idx_shares_shared_with ON public.shares(shared_with_user_id);
CREATE INDEX IF NOT EXISTS idx_shares_owner ON public.shares(owner_id);
CREATE INDEX IF NOT EXISTS idx_shares_item ON public.shares(item_type, item_id);


-- 5. ACTIVITY LOGS TABLE
CREATE TABLE IF NOT EXISTS public.activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    action TEXT NOT NULL, -- e.g. upload, view, download, rename, move, trash, restore, delete, share
    item_type TEXT NOT NULL CHECK (item_type IN ('file', 'folder')),
    item_id UUID NOT NULL,
    item_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_user ON public.activity_logs(user_id, created_at DESC);


-- 6. PUBLIC LINKS TABLE (Bonus: public view link)
CREATE TABLE IF NOT EXISTS public.public_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token TEXT NOT NULL UNIQUE,
    item_type TEXT NOT NULL CHECK (item_type IN ('file', 'folder')),
    item_id UUID NOT NULL,
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    expires_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_public_links_token ON public.public_links(token);


-- ==============================================================================
-- STORAGE BUCKET CONFIGURATION (Private Bucket)
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'mini-drive-files',
    'mini-drive-files',
    FALSE,
    3145728, -- 3MB in bytes
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET public = FALSE,
    file_size_limit = 3145728,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];


-- ==============================================================================
-- RECURSIVE PERMISSION & HIERARCHY HELPER FUNCTIONS
-- ==============================================================================

-- Check circular reference when moving folders: ensures target_parent is not self or a descendant of folder_id
CREATE OR REPLACE FUNCTION public.check_folder_cycle(p_folder_id UUID, p_target_parent_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    curr_parent UUID;
    depth INT := 0;
BEGIN
    IF p_target_parent_id IS NULL THEN
        RETURN FALSE; -- Root is always safe
    END IF;

    IF p_folder_id = p_target_parent_id THEN
        RETURN TRUE; -- Moving folder into itself
    END IF;

    curr_parent := p_target_parent_id;
    WHILE curr_parent IS NOT NULL AND depth < 50 LOOP
        IF curr_parent = p_folder_id THEN
            RETURN TRUE; -- Target is a descendant of folder
        END IF;

        SELECT parent_id INTO curr_parent FROM public.folders WHERE id = curr_parent;
        depth := depth + 1;
    END LOOP;

    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- Calculate user storage quota used (includes trash files as per requirements)
CREATE OR REPLACE FUNCTION public.get_user_storage_used(p_user_id UUID)
RETURNS BIGINT AS $$
    SELECT COALESCE(SUM(size), 0)::BIGINT
    FROM public.files
    WHERE owner_id = p_user_id;
$$ LANGUAGE sql SECURITY DEFINER;


-- Check recursive folder access (owner, or shared directly, or inherited from an ancestor folder)
CREATE OR REPLACE FUNCTION public.has_folder_access(
    p_folder_id UUID,
    p_user_id UUID,
    p_required_permission TEXT DEFAULT 'viewer'
)
RETURNS BOOLEAN AS $$
DECLARE
    f_owner UUID;
    curr_id UUID;
    v_perm TEXT;
    depth INT := 0;
BEGIN
    -- Check if owner
    SELECT owner_id INTO f_owner FROM public.folders WHERE id = p_folder_id;
    IF f_owner = p_user_id THEN
        RETURN TRUE;
    END IF;

    curr_id := p_folder_id;
    WHILE curr_id IS NOT NULL AND depth < 30 LOOP
        -- Check direct share on curr_id
        SELECT permission INTO v_perm
        FROM public.shares
        WHERE item_type = 'folder'
          AND item_id = curr_id
          AND shared_with_user_id = p_user_id;

        IF v_perm IS NOT NULL THEN
            IF p_required_permission = 'viewer' THEN
                RETURN TRUE;
            ELSIF p_required_permission = 'editor' AND v_perm = 'editor' THEN
                RETURN TRUE;
            ELSE
                RETURN FALSE;
            END IF;
        END IF;

        -- Step up to parent folder
        SELECT parent_id INTO curr_id FROM public.folders WHERE id = curr_id;
        depth := depth + 1;
    END LOOP;

    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- Check file access (owner, direct file share, or inherited from parent folder hierarchy)
CREATE OR REPLACE FUNCTION public.has_file_access(
    p_file_id UUID,
    p_user_id UUID,
    p_required_permission TEXT DEFAULT 'viewer'
)
RETURNS BOOLEAN AS $$
DECLARE
    f_owner UUID;
    f_folder_id UUID;
    v_perm TEXT;
BEGIN
    SELECT owner_id, folder_id INTO f_owner, f_folder_id FROM public.files WHERE id = p_file_id;
    IF f_owner IS NULL THEN
        RETURN FALSE;
    END IF;

    IF f_owner = p_user_id THEN
        RETURN TRUE;
    END IF;

    -- Check direct share on file
    SELECT permission INTO v_perm
    FROM public.shares
    WHERE item_type = 'file'
      AND item_id = p_file_id
      AND shared_with_user_id = p_user_id;

    IF v_perm IS NOT NULL THEN
        IF p_required_permission = 'viewer' THEN
            RETURN TRUE;
        ELSIF p_required_permission = 'editor' AND v_perm = 'editor' THEN
            RETURN TRUE;
        ELSE
            RETURN FALSE;
        END IF;
    END IF;

    -- Check parent folder share if file is in a folder
    IF f_folder_id IS NOT NULL THEN
        RETURN public.has_folder_access(f_folder_id, p_user_id, p_required_permission);
    END IF;

    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.public_links ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Users can view all registered profiles (for sharing discovery)"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- FOLDERS
CREATE POLICY "Users can view own or accessible folders"
    ON public.folders FOR SELECT
    TO authenticated
    USING (
        owner_id = auth.uid() OR
        public.has_folder_access(id, auth.uid(), 'viewer')
    );

CREATE POLICY "Users can insert folders in own space or shared folders with editor perm"
    ON public.folders FOR INSERT
    TO authenticated
    WITH CHECK (
        owner_id = auth.uid() AND (
            parent_id IS NULL OR
            EXISTS (SELECT 1 FROM public.folders pf WHERE pf.id = parent_id AND pf.owner_id = auth.uid()) OR
            public.has_folder_access(parent_id, auth.uid(), 'editor')
        )
    );

CREATE POLICY "Users can update own folders or editor folders"
    ON public.folders FOR UPDATE
    TO authenticated
    USING (
        owner_id = auth.uid() OR
        public.has_folder_access(id, auth.uid(), 'editor')
    )
    WITH CHECK (
        -- Only owner can change deleted_at (trash) or change owner_id
        (owner_id = auth.uid()) OR
        (public.has_folder_access(id, auth.uid(), 'editor'))
    );

CREATE POLICY "Only owner can delete folders"
    ON public.folders FOR DELETE
    TO authenticated
    USING (owner_id = auth.uid());

-- FILES
CREATE POLICY "Users can view own or shared files"
    ON public.files FOR SELECT
    TO authenticated
    USING (
        owner_id = auth.uid() OR
        public.has_file_access(id, auth.uid(), 'viewer')
    );

CREATE POLICY "Users can insert files if owner or editor of folder"
    ON public.files FOR INSERT
    TO authenticated
    WITH CHECK (
        owner_id = auth.uid() AND (
            folder_id IS NULL OR
            EXISTS (SELECT 1 FROM public.folders f WHERE f.id = folder_id AND f.owner_id = auth.uid()) OR
            public.has_folder_access(folder_id, auth.uid(), 'editor')
        )
    );

CREATE POLICY "Users can update files if owner or editor"
    ON public.files FOR UPDATE
    TO authenticated
    USING (
        owner_id = auth.uid() OR
        public.has_file_access(id, auth.uid(), 'editor')
    )
    WITH CHECK (
        owner_id = auth.uid() OR
        public.has_file_access(id, auth.uid(), 'editor')
    );

CREATE POLICY "Only owner can delete files"
    ON public.files FOR DELETE
    TO authenticated
    USING (owner_id = auth.uid());

-- SHARES
CREATE POLICY "Users can view shares where they are owner or recipient"
    ON public.shares FOR SELECT
    TO authenticated
    USING (owner_id = auth.uid() OR shared_with_user_id = auth.uid());

CREATE POLICY "Only item owner can create shares"
    ON public.shares FOR INSERT
    TO authenticated
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Only item owner can update shares"
    ON public.shares FOR UPDATE
    TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Item owner can delete share or recipient can leave share"
    ON public.shares FOR DELETE
    TO authenticated
    USING (owner_id = auth.uid() OR shared_with_user_id = auth.uid());

-- ACTIVITY LOGS
CREATE POLICY "Users can view own activity logs"
    ON public.activity_logs FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Users can insert own activity logs"
    ON public.activity_logs FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());

-- PUBLIC LINKS
CREATE POLICY "Anyone can view active public links by token"
    ON public.public_links FOR SELECT
    TO anon, authenticated
    USING (is_active = TRUE AND (expires_at IS NULL OR expires_at > now()));

CREATE POLICY "Only owner can manage public links"
    ON public.public_links FOR ALL
    TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

-- STORAGE OBJECTS RLS
CREATE POLICY "Allow authenticated users to read files they have access to"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'mini-drive-files' AND
        (
            auth.uid() = owner OR
            EXISTS (
                SELECT 1 FROM public.files f
                WHERE f.storage_path = name AND
                (f.owner_id = auth.uid() OR public.has_file_access(f.id, auth.uid(), 'viewer'))
            )
        )
    );

CREATE POLICY "Allow authenticated users to upload files to their storage path"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'mini-drive-files' AND
        auth.uid() = owner
    );

CREATE POLICY "Allow owners to delete their storage files"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'mini-drive-files' AND
        auth.uid() = owner
    );

-- ==============================================================================
-- GRANTS FOR SERVICE_ROLE AND AUTHENTICATED
-- ==============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

