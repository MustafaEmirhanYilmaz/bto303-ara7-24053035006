export interface Task {
  id: number;
  title: string;
  done: boolean;
  createdAt: string;
}

export interface TaskRow {
  id: number | string;
  title: string;
  done: boolean;
  created_at: string;
}

export interface TaskStats {
  total: number;
  completed: number;
  pending: number;
  completionRate: number;
}

export interface WeatherData {
  city: string;
  temperature: number;
  windSpeed: number;
  unit: string;
  updatedAt: string;
}
