export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      assistant_changes: {
        Row: {
          after: Json
          before: Json | null
          call_id: string
          created_at: string
          id: number
          row_id: string
          table_name: string
          undone_at: string | null
          user_id: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      assistant_log: {
        Row: {
          call_id: string | null
          created_at: string
          id: string
          summary: string
          user_id: string
        }
        Insert: {
          call_id?: string | null
          created_at?: string
          id?: string
          summary: string
          user_id: string
        }
        Update: {
          call_id?: string | null
          created_at?: string
          id?: string
          summary?: string
          user_id?: string
        }
        Relationships: []
      }
      books: {
        Row: {
          author: string | null
          created_at: string
          current_page: number
          finished_on: string | null
          id: string
          started_on: string | null
          status: string
          title: string
          total_pages: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          author?: string | null
          created_at?: string
          current_page?: number
          finished_on?: string | null
          id?: string
          started_on?: string | null
          status?: string
          title: string
          total_pages?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          author?: string | null
          created_at?: string
          current_page?: number
          finished_on?: string | null
          id?: string
          started_on?: string | null
          status?: string
          title?: string
          total_pages?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      diary_entries: {
        Row: {
          archived_at: string | null
          author: string
          body: string
          created_at: string
          date: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          author?: string
          body: string
          created_at?: string
          date: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          author?: string
          body?: string
          created_at?: string
          date?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      entries: {
        Row: {
          created_at: string
          date: string
          id: string
          note: string | null
          season_id: string
          sphere_id: string
          status: Database["public"]["Enums"]["entry_status"]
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
          status: Database["public"]["Enums"]["entry_status"]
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
          status?: Database["public"]["Enums"]["entry_status"]
          task_id?: string | null
          user_id?: string
          xp_delta?: number
        }
        Relationships: [
          {
            foreignKeyName: "entries_season_fk"
            columns: ["season_id", "user_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "entries_sphere_fk"
            columns: ["sphere_id", "user_id"]
            isOneToOne: false
            referencedRelation: "spheres"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "entries_task_fk"
            columns: ["task_id", "user_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      finance_accounts: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          kind: string
          name: string
          sort_order: number
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          name: string
          sort_order?: number
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          name?: string
          sort_order?: number
          user_id?: string
        }
        Relationships: []
      }
      finance_balances: {
        Row: {
          amount: number
          created_at: string
          date: string
          holding_id: string
          id: string
          updated_at: string
          usd_kzt: number | null
          usd_value: number | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          date: string
          holding_id: string
          id?: string
          updated_at?: string
          usd_kzt?: number | null
          usd_value?: number | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          holding_id?: string
          id?: string
          updated_at?: string
          usd_kzt?: number | null
          usd_value?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_balances_holding_fk"
            columns: ["holding_id", "user_id"]
            isOneToOne: false
            referencedRelation: "finance_holdings"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      finance_flows: {
        Row: {
          amount: number
          archived_at: string | null
          category: string
          created_at: string
          currency: string
          date: string
          id: string
          kind: string
          usd_kzt: number | null
          usd_value: number | null
          user_id: string
        }
        Insert: {
          amount: number
          archived_at?: string | null
          category: string
          created_at?: string
          currency: string
          date: string
          id?: string
          kind: string
          usd_kzt?: number | null
          usd_value?: number | null
          user_id: string
        }
        Update: {
          amount?: number
          archived_at?: string | null
          category?: string
          created_at?: string
          currency?: string
          date?: string
          id?: string
          kind?: string
          usd_kzt?: number | null
          usd_value?: number | null
          user_id?: string
        }
        Relationships: []
      }
      finance_holdings: {
        Row: {
          account_id: string
          apr: number | null
          archived_at: string | null
          asset: string
          created_at: string
          id: string
          in_work: boolean
          label: string | null
          manual_price_usd: number | null
          sort_order: number
          user_id: string
        }
        Insert: {
          account_id: string
          apr?: number | null
          archived_at?: string | null
          asset: string
          created_at?: string
          id?: string
          in_work?: boolean
          label?: string | null
          manual_price_usd?: number | null
          sort_order?: number
          user_id: string
        }
        Update: {
          account_id?: string
          apr?: number | null
          archived_at?: string | null
          asset?: string
          created_at?: string
          id?: string
          in_work?: boolean
          label?: string | null
          manual_price_usd?: number | null
          sort_order?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_holdings_account_fk"
            columns: ["account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      goals: {
        Row: {
          archived_at: string | null
          created_at: string
          done_on: string | null
          id: string
          metric_id: string | null
          sort_order: number
          target_date: string | null
          title: string
          updated_at: string
          user_id: string
          why: string | null
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          done_on?: string | null
          id?: string
          metric_id?: string | null
          sort_order?: number
          target_date?: string | null
          title: string
          updated_at?: string
          user_id: string
          why?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          done_on?: string | null
          id?: string
          metric_id?: string | null
          sort_order?: number
          target_date?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          why?: string | null
        }
        Relationships: []
      }
      health_tokens: {
        Row: {
          created_at: string
          last_used_at: string | null
          token_hash: string
          user_id: string
        }
        Insert: {
          created_at?: string
          last_used_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_used_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      metric_values: {
        Row: {
          created_at: string
          date: string
          id: string
          metric_id: string
          updated_at: string
          user_id: string
          value: number
        }
        Insert: {
          created_at?: string
          date: string
          id?: string
          metric_id: string
          updated_at?: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          metric_id?: string
          updated_at?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "metric_values_metric_fk"
            columns: ["metric_id", "user_id"]
            isOneToOne: false
            referencedRelation: "metrics"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      metrics: {
        Row: {
          archived_at: string | null
          color: string
          created_at: string
          higher_is_better: boolean
          id: string
          name: string
          quick_entry: boolean
          sort_order: number
          source: string | null
          source_key: string | null
          start_date: string | null
          start_value: number | null
          target_date: string | null
          target_value: number | null
          unit: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          color: string
          created_at?: string
          higher_is_better?: boolean
          id?: string
          name: string
          quick_entry?: boolean
          sort_order?: number
          source?: string | null
          source_key?: string | null
          start_date?: string | null
          start_value?: number | null
          target_date?: string | null
          target_value?: number | null
          unit?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          color?: string
          created_at?: string
          higher_is_better?: boolean
          id?: string
          name?: string
          quick_entry?: boolean
          sort_order?: number
          source?: string | null
          source_key?: string | null
          start_date?: string | null
          start_value?: number | null
          target_date?: string | null
          target_value?: number | null
          unit?: string
          user_id?: string
        }
        Relationships: []
      }
      plan_items: {
        Row: {
          archived_at: string | null
          created_at: string
          date: string
          done_on: string | null
          goal_id: string | null
          id: string
          scope: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          date: string
          done_on?: string | null
          goal_id?: string | null
          id?: string
          scope: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          date?: string
          done_on?: string | null
          goal_id?: string | null
          id?: string
          scope?: string
          title?: string
          updated_at?: string
          user_id?: string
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
          level_growth_percent: number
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
          level_growth_percent?: number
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
          level_growth_percent?: number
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
          kind: Database["public"]["Enums"]["task_kind"]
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
          kind: Database["public"]["Enums"]["task_kind"]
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
          kind?: Database["public"]["Enums"]["task_kind"]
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
        Relationships: [
          {
            foreignKeyName: "tasks_sphere_fk"
            columns: ["sphere_id", "user_id"]
            isOneToOne: false
            referencedRelation: "spheres"
            referencedColumns: ["id", "user_id"]
          },
        ]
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
      weekly_reviews: {
        Row: {
          created_at: string
          focus: string | null
          got_in_way: string | null
          id: string
          updated_at: string
          user_id: string
          week_start: string
          went_well: string | null
        }
        Insert: {
          created_at?: string
          focus?: string | null
          got_in_way?: string | null
          id?: string
          updated_at?: string
          user_id: string
          week_start: string
          went_well?: string | null
        }
        Update: {
          created_at?: string
          focus?: string | null
          got_in_way?: string | null
          id?: string
          updated_at?: string
          user_id?: string
          week_start?: string
          went_well?: string | null
        }
        Relationships: []
      }
      whoop_connections: {
        Row: {
          access_token: string
          connected_at: string
          disconnected_at: string | null
          expires_at: string
          last_error: string | null
          last_synced_at: string | null
          refresh_token: string
          scope: string
          updated_at: string
          user_id: string
          whoop_user_id: number | null
        }
        Insert: {
          access_token?: string
          connected_at?: string
          disconnected_at?: string | null
          expires_at?: string
          last_error?: string | null
          last_synced_at?: string | null
          refresh_token?: string
          scope?: string
          updated_at?: string
          user_id: string
          whoop_user_id?: number | null
        }
        Update: {
          access_token?: string
          connected_at?: string
          disconnected_at?: string | null
          expires_at?: string
          last_error?: string | null
          last_synced_at?: string | null
          refresh_token?: string
          scope?: string
          updated_at?: string
          user_id?: string
          whoop_user_id?: number | null
        }
        Relationships: []
      }
      workout_days: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          sort_order: number
          title: string
          updated_at: string
          user_id: string
          weekday: number
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          sort_order?: number
          title: string
          updated_at?: string
          user_id: string
          weekday: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          sort_order?: number
          title?: string
          updated_at?: string
          user_id?: string
          weekday?: number
        }
        Relationships: []
      }
      workout_exercises: {
        Row: {
          archived_at: string | null
          created_at: string
          day_id: string
          id: string
          name: string
          note: string | null
          sets: number
          sort_order: number
          target: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          day_id: string
          id?: string
          name: string
          note?: string | null
          sets?: number
          sort_order?: number
          target?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          day_id?: string
          id?: string
          name?: string
          note?: string | null
          sets?: number
          sort_order?: number
          target?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_sets: {
        Row: {
          created_at: string
          date: string
          done: boolean
          exercise_id: string
          id: string
          set_no: number
          updated_at: string
          user_id: string
          value: number | null
          weight: number | null
        }
        Insert: {
          created_at?: string
          date: string
          done?: boolean
          exercise_id: string
          id?: string
          set_no: number
          updated_at?: string
          user_id: string
          value?: number | null
          weight?: number | null
        }
        Update: {
          created_at?: string
          date?: string
          done?: boolean
          exercise_id?: string
          id?: string
          set_no?: number
          updated_at?: string
          user_id?: string
          value?: number | null
          weight?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      clear_daily: {
        Args: { p_date: string; p_task_id: string }
        Returns: undefined
      }
      close_days: {
        Args: { p_entries: Json; p_last_processed: string }
        Returns: number
      }
      end_season: {
        Args: { p_length_days: number; p_name: string; p_start_date: string }
        Returns: string
      }
      ingest_health: {
        Args: { p_date: string | null; p_token: string; p_values: Json }
        Returns: number
      }
      is_direct_session: { Args: never; Returns: boolean }
      mark_adhoc: {
        Args: { p_date: string; p_task_id: string }
        Returns: undefined
      }
      mark_daily: {
        Args: {
          p_date: string
          p_status: Database["public"]["Enums"]["entry_status"]
          p_task_id: string
        }
        Returns: undefined
      }
      replace_workout_program: {
        Args: { p_days: Json }
        Returns: number
      }
      undo_assistant_call: { Args: { p_call_id: string }; Returns: number }
    }
    Enums: {
      entry_status:
        | "full"
        | "min"
        | "missed"
        | "rest"
        | "adhoc"
        | "adjustment"
        | "cleared"
      task_kind: "daily" | "adhoc"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      entry_status: [
        "full",
        "min",
        "missed",
        "rest",
        "adhoc",
        "adjustment",
        "cleared",
      ],
      task_kind: ["daily", "adhoc"],
    },
  },
} as const
