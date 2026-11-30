import React from 'react';
import { getProfile, getStorageQuota } from '@/actions/profile';
import { ProfileManager } from '@/components/dashboard/profile-manager';
import { redirect } from 'next/navigation';

export default async function ProfilePage() {
  const profile = await getProfile();

  if (!profile) {
    redirect('/giris');
  }

  const quota = await getStorageQuota(profile.id);

  return <ProfileManager profile={profile} quota={quota} />;
}
