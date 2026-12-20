export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      academic_calendar: {
        Row: {
          date: string;
          is_effective: boolean;
          title: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          date: string;
          is_effective: boolean;
          title: string;
          type: string;
        };
        Update: {
          date?: string;
          is_effective?: boolean;
          title?: string;
          type?: string;
        };
        Relationships: [];
      };
      activity_logs: {
        Row: {
          action: string | null;
          actor_id: string | null;
          created_at: string | null;
          entity: string | null;
          id: number;
          new_value: Json | null;
          old_value: Json | null;
        };
        ComputedFields: never;
        Insert: {
          action?: string | null;
          actor_id?: string | null;
          created_at?: string | null;
          entity?: string | null;
          id?: never;
          new_value?: Json | null;
          old_value?: Json | null;
        };
        Update: {
          action?: string | null;
          actor_id?: string | null;
          created_at?: string | null;
          entity?: string | null;
          id?: never;
          new_value?: Json | null;
          old_value?: Json | null;
        };
        Relationships: [];
      };
      assignment_completions: {
        Row: {
          post_id: string;
          student: string;
        };
        ComputedFields: never;
        Insert: {
          post_id: string;
          student?: string;
        };
        Update: {
          post_id?: string;
          student?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assignment_completions_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "class_posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assignment_completions_student_fkey";
            columns: ["student"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      cash_categories: {
        Row: {
          kind: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          kind: string;
          name: string;
        };
        Update: {
          kind?: string;
          name?: string;
        };
        Relationships: [];
      };
      cash_dues: {
        Row: {
          amount_due: number;
          amount_paid: number;
          id: string;
          period_id: string;
          status: string | null;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_due: number;
          amount_paid?: number;
          id?: string;
          period_id: string;
          status?: never;
          student_id: string;
        };
        Update: {
          amount_due?: number;
          amount_paid?: number;
          id?: string;
          period_id?: string;
          status?: never;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cash_dues_period_id_fkey";
            columns: ["period_id"];
            isOneToOne: false;
            referencedRelation: "cash_periods";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cash_dues_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      cash_payments: {
        Row: {
          amount: number;
          cancel_reason: string | null;
          created_at: string | null;
          deleted_at: string | null;
          due_id: string;
          id: string;
          method: string;
          note: string | null;
          paid_at: string;
          proof_path: string | null;
          recorded_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          cancel_reason?: string | null;
          created_at?: string | null;
          deleted_at?: string | null;
          due_id: string;
          id?: string;
          method: string;
          note?: string | null;
          paid_at: string;
          proof_path?: string | null;
          recorded_by?: string | null;
        };
        Update: {
          amount?: number;
          cancel_reason?: string | null;
          created_at?: string | null;
          deleted_at?: string | null;
          due_id?: string;
          id?: string;
          method?: string;
          note?: string | null;
          paid_at?: string;
          proof_path?: string | null;
          recorded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cash_payments_due_id_fkey";
            columns: ["due_id"];
            isOneToOne: false;
            referencedRelation: "cash_dues";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cash_payments_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      cash_period_days: {
        Row: {
          date: string;
          is_counted: boolean;
          period_id: string;
          reason: string | null;
        };
        ComputedFields: never;
        Insert: {
          date: string;
          is_counted: boolean;
          period_id: string;
          reason?: string | null;
        };
        Update: {
          date?: string;
          is_counted?: boolean;
          period_id?: string;
          reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cash_period_days_period_id_fkey";
            columns: ["period_id"];
            isOneToOne: false;
            referencedRelation: "cash_periods";
            referencedColumns: ["id"];
          },
        ];
      };
      cash_periods: {
        Row: {
          amount_due: number;
          closed_at: string | null;
          closed_by: string | null;
          closing_balance: number | null;
          daily_rate_snapshot: number;
          due_date: string;
          effective_days: number;
          end_date: string;
          id: string;
          label: string;
          period_type: string;
          reason: string | null;
          start_date: string;
        };
        ComputedFields: never;
        Insert: {
          amount_due: number;
          closed_at?: string | null;
          closed_by?: string | null;
          closing_balance?: number | null;
          daily_rate_snapshot: number;
          due_date: string;
          effective_days?: number;
          end_date: string;
          id?: string;
          label: string;
          period_type: string;
          reason?: string | null;
          start_date: string;
        };
        Update: {
          amount_due?: number;
          closed_at?: string | null;
          closed_by?: string | null;
          closing_balance?: number | null;
          daily_rate_snapshot?: number;
          due_date?: string;
          effective_days?: number;
          end_date?: string;
          id?: string;
          label?: string;
          period_type?: string;
          reason?: string | null;
          start_date?: string;
        };
        Relationships: [];
      };
      cash_settings: {
        Row: {
          daily_rate: number;
          dual_approval_threshold: number;
          due_day: number;
          id: number;
          period_unit: string;
          public_summary: boolean;
          require_proof: boolean;
          school_days: number[];
          weekly_rate: number;
        };
        ComputedFields: never;
        Insert: {
          daily_rate?: number;
          dual_approval_threshold?: number;
          due_day?: number;
          id?: number;
          period_unit?: string;
          public_summary?: boolean;
          require_proof?: boolean;
          school_days?: number[];
          weekly_rate?: number;
        };
        Update: {
          daily_rate?: number;
          dual_approval_threshold?: number;
          due_day?: number;
          id?: number;
          period_unit?: string;
          public_summary?: boolean;
          require_proof?: boolean;
          school_days?: number[];
          weekly_rate?: number;
        };
        Relationships: [];
      };
      cash_transactions: {
        Row: {
          amount: number;
          cancel_reason: string | null;
          category: string;
          created_at: string | null;
          created_by: string | null;
          date: string;
          deleted_at: string | null;
          description: string;
          id: string;
          pending: boolean;
          period_id: string;
          proof_path: string | null;
          source_payment_id: string | null;
          verified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          cancel_reason?: string | null;
          category: string;
          created_at?: string | null;
          created_by?: string | null;
          date: string;
          deleted_at?: string | null;
          description: string;
          id?: string;
          pending?: boolean;
          period_id: string;
          proof_path?: string | null;
          source_payment_id?: string | null;
          verified_by?: string | null;
        };
        Update: {
          amount?: number;
          cancel_reason?: string | null;
          category?: string;
          created_at?: string | null;
          created_by?: string | null;
          date?: string;
          deleted_at?: string | null;
          description?: string;
          id?: string;
          pending?: boolean;
          period_id?: string;
          proof_path?: string | null;
          source_payment_id?: string | null;
          verified_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cash_transactions_category_fkey";
            columns: ["category"];
            isOneToOne: false;
            referencedRelation: "cash_categories";
            referencedColumns: ["name"];
          },
          {
            foreignKeyName: "cash_transactions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cash_transactions_period_id_fkey";
            columns: ["period_id"];
            isOneToOne: false;
            referencedRelation: "cash_periods";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cash_transactions_source_payment_id_fkey";
            columns: ["source_payment_id"];
            isOneToOne: true;
            referencedRelation: "cash_payments";
            referencedColumns: ["id"];
          },
        ];
      };
      class_posts: {
        Row: {
          asset: string | null;
          author: string | null;
          author_name: string | null;
          body: string | null;
          bytes: number | null;
          created_at: string | null;
          deadline: string | null;
          ends: string | null;
          id: string;
          is_public: boolean | null;
          pinned: boolean | null;
          section: string;
          starts: string | null;
          subject: string | null;
          title: string;
          video: string | null;
          weekday: number | null;
        };
        ComputedFields: never;
        Insert: {
          asset?: string | null;
          author?: string | null;
          author_name?: string | null;
          body?: string | null;
          bytes?: number | null;
          created_at?: string | null;
          deadline?: string | null;
          ends?: string | null;
          id?: string;
          is_public?: boolean | null;
          pinned?: boolean | null;
          section: string;
          starts?: string | null;
          subject?: string | null;
          title: string;
          video?: string | null;
          weekday?: number | null;
        };
        Update: {
          asset?: string | null;
          author?: string | null;
          author_name?: string | null;
          body?: string | null;
          bytes?: number | null;
          created_at?: string | null;
          deadline?: string | null;
          ends?: string | null;
          id?: string;
          is_public?: boolean | null;
          pinned?: boolean | null;
          section?: string;
          starts?: string | null;
          subject?: string | null;
          title?: string;
          video?: string | null;
          weekday?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "class_posts_author_fkey";
            columns: ["author"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      class_profile: {
        Row: {
          about: string | null;
          academic_year: string | null;
          class_name: string;
          hero_image_url: string | null;
          homeroom_teacher: string | null;
          instagram_class: string | null;
          instagram_school: string | null;
          instagram_teacher: string | null;
          jargon: string | null;
          mission: string | null;
          school_name: string | null;
          student_count: number | null;
          vision: string | null;
        };
        ComputedFields: never;
        Insert: {
          about?: string | null;
          academic_year?: string | null;
          class_name: string;
          hero_image_url?: string | null;
          homeroom_teacher?: string | null;
          instagram_class?: string | null;
          instagram_school?: string | null;
          instagram_teacher?: string | null;
          jargon?: string | null;
          mission?: string | null;
          school_name?: string | null;
          student_count?: number | null;
          vision?: string | null;
        };
        Update: {
          about?: string | null;
          academic_year?: string | null;
          class_name?: string;
          hero_image_url?: string | null;
          homeroom_teacher?: string | null;
          instagram_class?: string | null;
          instagram_school?: string | null;
          instagram_teacher?: string | null;
          jargon?: string | null;
          mission?: string | null;
          school_name?: string | null;
          student_count?: number | null;
          vision?: string | null;
        };
        Relationships: [];
      };
      feedback: {
        Row: {
          category: string;
          created_at: string | null;
          id: string;
          message: string;
          recipient: string;
          sender: string | null;
          status: string | null;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string | null;
          id?: string;
          message: string;
          recipient: string;
          sender?: string | null;
          status?: string | null;
        };
        Update: {
          category?: string;
          created_at?: string | null;
          id?: string;
          message?: string;
          recipient?: string;
          sender?: string | null;
          status?: string | null;
        };
        Relationships: [];
      };
      feedback_limits: {
        Row: {
          created_at: string | null;
          fingerprint: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          fingerprint?: string | null;
        };
        Update: {
          created_at?: string | null;
          fingerprint?: string | null;
        };
        Relationships: [];
      };
      organizations: {
        Row: {
          display_name: string | null;
          order_index: number;
          photo_url: string | null;
          slug: string | null;
          title_label: string | null;
        };
        ComputedFields: never;
        Insert: {
          display_name?: string | null;
          order_index: number;
          photo_url?: string | null;
          slug?: string | null;
          title_label?: string | null;
        };
        Update: {
          display_name?: string | null;
          order_index?: number;
          photo_url?: string | null;
          slug?: string | null;
          title_label?: string | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string | null;
          email: string | null;
          id: string;
          must_change_password: boolean;
          role: string | null;
          student_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          email?: string | null;
          id: string;
          must_change_password?: boolean;
          role?: string | null;
          student_id?: string | null;
        };
        Update: {
          created_at?: string | null;
          email?: string | null;
          id?: string;
          must_change_password?: boolean;
          role?: string | null;
          student_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: true;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      requests: {
        Row: {
          actor: string | null;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          actor?: string | null;
          id: string;
        };
        Update: {
          actor?: string | null;
          id?: string;
        };
        Relationships: [];
      };
      roster_invites: {
        Row: {
          created_at: string;
          student_id: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          student_id: string;
          token: string;
        };
        Update: {
          created_at?: string;
          student_id?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "roster_invites_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: true;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      students: {
        Row: {
          active: boolean | null;
          bio: string | null;
          full_name: string;
          hobby: string | null;
          id: string;
          is_public: boolean | null;
          nickname: string | null;
          nis: string | null;
          origin: string | null;
          photo_url: string | null;
          quote: string | null;
          slug: string;
          social: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean | null;
          bio?: string | null;
          full_name: string;
          hobby?: string | null;
          id?: string;
          is_public?: boolean | null;
          nickname?: string | null;
          nis?: string | null;
          origin?: string | null;
          photo_url?: string | null;
          quote?: string | null;
          slug: string;
          social?: string | null;
        };
        Update: {
          active?: boolean | null;
          bio?: string | null;
          full_name?: string;
          hobby?: string | null;
          id?: string;
          is_public?: boolean | null;
          nickname?: string | null;
          nis?: string | null;
          origin?: string | null;
          photo_url?: string | null;
          quote?: string | null;
          slug?: string;
          social?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      v_cash_balance: {
        Row: {
          balance: number | null;
          expense: number | null;
          income: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      v_cash_public_summary: {
        Row: {
          balance: number | null;
          expense: number | null;
          income: number | null;
          label: string | null;
          paid: number | null;
          total: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      v_ledger: {
        Row: {
          amount: number | null;
          balance: number | null;
          category: string | null;
          date: string | null;
          description: string | null;
          id: string | null;
          kind: string | null;
          period_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      v_period_calculation: {
        Row: {
          date: string | null;
          is_counted: boolean | null;
          period_id: string | null;
          reason: string | null;
        };
        ComputedFields: never;
        Insert: {
          date?: string | null;
          is_counted?: boolean | null;
          period_id?: string | null;
          reason?: string | null;
        };
        Update: {
          date?: string | null;
          is_counted?: boolean | null;
          period_id?: string | null;
          reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cash_period_days_period_id_fkey";
            columns: ["period_id"];
            isOneToOne: false;
            referencedRelation: "cash_periods";
            referencedColumns: ["id"];
          },
        ];
      };
      v_period_progress: {
        Row: {
          arrears: number | null;
          billed: number | null;
          collected: number | null;
          paid: number | null;
          period_id: string | null;
          total: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      v_public_lessons: {
        Row: {
          body: string | null;
          ends: string | null;
          starts: string | null;
          subject: string | null;
          title: string | null;
          weekday: number | null;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          ends?: string | null;
          starts?: string | null;
          subject?: string | null;
          title?: string | null;
          weekday?: number | null;
        };
        Update: {
          body?: string | null;
          ends?: string | null;
          starts?: string | null;
          subject?: string | null;
          title?: string | null;
          weekday?: number | null;
        };
        Relationships: [];
      };
      v_public_members: {
        Row: {
          full_name: string | null;
          photo_url: string | null;
          slug: string | null;
        };
        ComputedFields: never;
        Insert: {
          full_name?: string | null;
          photo_url?: string | null;
          slug?: string | null;
        };
        Update: {
          full_name?: string | null;
          photo_url?: string | null;
          slug?: string | null;
        };
        Relationships: [];
      };
      v_public_pickets: {
        Row: {
          body: string | null;
          subject: string | null;
          title: string | null;
          weekday: number | null;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          subject?: string | null;
          title?: string | null;
          weekday?: number | null;
        };
        Update: {
          body?: string | null;
          subject?: string | null;
          title?: string | null;
          weekday?: number | null;
        };
        Relationships: [];
      };
      v_student_arrears: {
        Row: {
          arrears: number | null;
          billed: number | null;
          collected: number | null;
          student_id: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "cash_dues_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      approved: { Args: Record<PropertyKey, never>; Returns: boolean };
      cash_action: {
        Args: { op: string; request_id: string; x: Json };
        Returns: undefined;
      };
      class_state: { Args: Record<PropertyKey, never>; Returns: Json };
      has_role: { Args: { allowed: string[]; who: string }; Returns: boolean };
      payment_proofs: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          proof_path: string;
        }[];
      };
      school_week: { Args: Record<PropertyKey, never>; Returns: number[] };
      send_feedback: {
        Args: {
          anonymous: boolean;
          category: string;
          message: string;
          recipient: string;
          website: string;
        };
        Returns: undefined;
      };
      staff_names: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          name: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
