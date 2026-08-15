export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      entries: {
        Row: {
          created_at: string
          date: string
          id: string
          note: string | null
          season_id: string
          sphere_id: string
          status: Database['public']['Enums']['entry_status']
          task_id: string | null
          user_id: string
          xp_delta: number
        }
        Insert: {
          created_at?: string
          date: string
          id?: string
          note?: string | null
          season_id: string
          sphere_id: string
          status: Database['public']['Enums']['entry_status']
          task_id?: string | null
          user_id: string
          xp_delta: number
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          note?: string | null
          season_id?: string
          sphere_id?: string
          status?: Database['public']['Enums']['entry_status']
          task_id?: string | null
          user_id?: string
          xp_delta?: number
        }
        Relationships: []
      }
      seasons: {
        Row: {
          created_at: string
          ended_at: string | null
          id: string
          length_days: number
          name: string
          start_date: string
          user_id: string
        }
        Insert: {
          created_at?: string
          ended_at?: string | null
          id?: string
          length_days: number
          name: string
          start_date: string
          user_id: string
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          id?: string
          length_days?: number
          name?: string
          start_date?: string
          user_id?: string
        }
        Relationships: []
      }
      spheres: {
        Row: {
          archived_at: string | null
          color: string
          created_at: string
          hp_floor: number
          id: string
          is_active: boolean
          name: string
          sort_order: number
          user_id: string
          xp_per_level: number
        }
        Insert: {
          archived_at?: string | null
          color: string
          created_at?: string
          hp_floor?: number
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          user_id: string
          xp_per_level: number
        }
        Update: {
          archived_at?: string | null
          color?: string
          created_at?: string
          hp_floor?: number
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          user_id?: string
          xp_per_level?: number
        }
        Relationships: []
      }
      tasks: {
        Row: {
          archived_at: string | null
          created_at: string
          created_date: string
          daily_cap: number | null
          id: string
          is_active: boolean
          kind: Database['public']['Enums']['task_kind']
          notes: string | null
          rest_days_per_week: number
          sphere_id: string
          title: string
          user_id: string
          xp_full: number | null
          xp_min: number | null
          xp_miss: number | null
          xp_value: number | null
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_date: string
          daily_cap?: number | null
          id?: string
          is_active?: boolean
          kind: Database['public']['Enums']['task_kind']
          notes?: string | null
          rest_days_per_week?: number
          sphere_id: string
          title: string
          user_id: string
          xp_full?: number | null
          xp_min?: number | null
          xp_miss?: number | null
          xp_value?: number | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_date?: string
          daily_cap?: number | null
          id?: string
          is_active?: boolean
          kind?: Database['public']['Enums']['task_kind']
          notes?: string | null
          rest_days_per_week?: number
          sphere_id?: string
          title?: string
          user_id?: string
          xp_full?: number | null
          xp_min?: number | null
          xp_miss?: number | null
          xp_value?: number | null
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          created_at: string
          day_cutoff_hour: number
          last_processed_date: string | null
          timezone: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day_cutoff_hour?: number
          last_processed_date?: string | null
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day_cutoff_hour?: number
          last_processed_date?: string | null
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      entry_status: 'full' | 'min' | 'missed' | 'rest' | 'adhoc' | 'adjustment'
      task_kind: 'daily' | 'adhoc'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
