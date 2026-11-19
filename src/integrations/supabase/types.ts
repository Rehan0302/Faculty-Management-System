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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      appraisals: {
        Row: {
          appraisal_period: string
          comments: string | null
          faculty_profile_id: string | null
          id: string
          improvement_areas: string | null
          reviewer_profile_id: string | null
          score: number | null
          status: string | null
          strengths: string | null
        }
        Insert: {
          appraisal_period: string
          comments?: string | null
          faculty_profile_id?: string | null
          id?: string
          improvement_areas?: string | null
          reviewer_profile_id?: string | null
          score?: number | null
          status?: string | null
          strengths?: string | null
        }
        Update: {
          appraisal_period?: string
          comments?: string | null
          faculty_profile_id?: string | null
          id?: string
          improvement_areas?: string | null
          reviewer_profile_id?: string | null
          score?: number | null
          status?: string | null
          strengths?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appraisals_faculty_profile_id_fkey"
            columns: ["faculty_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appraisals_reviewer_profile_id_fkey"
            columns: ["reviewer_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_profile_id: string | null
          created_at: string | null
          details: Json | null
          id: string
          record_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          actor_profile_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_profile_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          record_id?: string | null
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          academic_year: string | null
          course_code: string
          course_name: string
          credits: number | null
          department_id: string | null
          description: string | null
          id: string
          is_active: boolean | null
          semester: number | null
        }
        Insert: {
          academic_year?: string | null
          course_code: string
          course_name: string
          credits?: number | null
          department_id?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          semester?: number | null
        }
        Update: {
          academic_year?: string | null
          course_code?: string
          course_name?: string
          credits?: number | null
          department_id?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          semester?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          code: string
          created_at: string | null
          description: string | null
          id: string
          name: string
        }
        Insert: {
          code: string
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          code?: string
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      faculty: {
        Row: {
          created_at: string | null
          date_of_joining: string | null
          designation: string | null
          employee_code: string | null
          id: string
          profile_id: string | null
          qualification: string | null
          specialization: string | null
        }
        Insert: {
          created_at?: string | null
          date_of_joining?: string | null
          designation?: string | null
          employee_code?: string | null
          id?: string
          profile_id?: string | null
          qualification?: string | null
          specialization?: string | null
        }
        Update: {
          created_at?: string | null
          date_of_joining?: string | null
          designation?: string | null
          employee_code?: string | null
          id?: string
          profile_id?: string | null
          qualification?: string | null
          specialization?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "faculty_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_balances: {
        Row: {
          allotted_days: number
          faculty_profile_id: string | null
          id: string
          leave_type_id: string | null
          leave_year: number
        }
        Insert: {
          allotted_days?: number
          faculty_profile_id?: string | null
          id?: string
          leave_type_id?: string | null
          leave_year: number
        }
        Update: {
          allotted_days?: number
          faculty_profile_id?: string | null
          id?: string
          leave_type_id?: string | null
          leave_year?: number
        }
        Relationships: [
          {
            foreignKeyName: "leave_balances_faculty_profile_id_fkey"
            columns: ["faculty_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_balances_leave_type_id_fkey"
            columns: ["leave_type_id"]
            isOneToOne: false
            referencedRelation: "leave_types"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_requests: {
        Row: {
          approver_comment: string | null
          approver_profile_id: string | null
          created_at: string | null
          days_requested: number
          end_date: string
          faculty_profile_id: string | null
          id: string
          leave_type_id: string | null
          reason: string
          reviewed_at: string | null
          start_date: string
          status: string | null
        }
        Insert: {
          approver_comment?: string | null
          approver_profile_id?: string | null
          created_at?: string | null
          days_requested: number
          end_date: string
          faculty_profile_id?: string | null
          id?: string
          leave_type_id?: string | null
          reason: string
          reviewed_at?: string | null
          start_date: string
          status?: string | null
        }
        Update: {
          approver_comment?: string | null
          approver_profile_id?: string | null
          created_at?: string | null
          days_requested?: number
          end_date?: string
          faculty_profile_id?: string | null
          id?: string
          leave_type_id?: string | null
          reason?: string
          reviewed_at?: string | null
          start_date?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_approver_profile_id_fkey"
            columns: ["approver_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_faculty_profile_id_fkey"
            columns: ["faculty_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_leave_type_id_fkey"
            columns: ["leave_type_id"]
            isOneToOne: false
            referencedRelation: "leave_types"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_types: {
        Row: {
          annual_allowance: number
          code: string
          description: string | null
          id: string
          is_active: boolean | null
          name: string
        }
        Insert: {
          annual_allowance?: number
          code: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          annual_allowance?: number
          code?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string | null
          id: string
          message: string
          notification_type: string | null
          read_at: string | null
          recipient_profile_id: string | null
          related_record_id: string | null
          title: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          message: string
          notification_type?: string | null
          read_at?: string | null
          recipient_profile_id?: string | null
          related_record_id?: string | null
          title: string
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string
          notification_type?: string | null
          read_at?: string | null
          recipient_profile_id?: string | null
          related_record_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_profile_id_fkey"
            columns: ["recipient_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string | null
          department_id: string | null
          email: string
          full_name: string
          id: string
          is_active: boolean | null
          phone: string | null
          role: string
        }
        Insert: {
          created_at?: string | null
          department_id?: string | null
          email: string
          full_name?: string
          id: string
          is_active?: boolean | null
          phone?: string | null
          role?: string
        }
        Update: {
          created_at?: string | null
          department_id?: string | null
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean | null
          phone?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_entries: {
        Row: {
          academic_year: string | null
          course_id: string | null
          day_of_week: number
          end_time: string
          faculty_profile_id: string | null
          id: string
          room: string | null
          semester: number | null
          start_time: string
        }
        Insert: {
          academic_year?: string | null
          course_id?: string | null
          day_of_week: number
          end_time: string
          faculty_profile_id?: string | null
          id?: string
          room?: string | null
          semester?: number | null
          start_time: string
        }
        Update: {
          academic_year?: string | null
          course_id?: string | null
          day_of_week?: number
          end_time?: string
          faculty_profile_id?: string | null
          id?: string
          room?: string | null
          semester?: number | null
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "timetable_entries_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_entries_faculty_profile_id_fkey"
            columns: ["faculty_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      workload_assignments: {
        Row: {
          academic_year: string
          assignment_type: string | null
          course_id: string | null
          faculty_profile_id: string | null
          id: string
          notes: string | null
          semester: number | null
          weekly_hours: number
        }
        Insert: {
          academic_year: string
          assignment_type?: string | null
          course_id?: string | null
          faculty_profile_id?: string | null
          id?: string
          notes?: string | null
          semester?: number | null
          weekly_hours?: number
        }
        Update: {
          academic_year?: string
          assignment_type?: string | null
          course_id?: string | null
          faculty_profile_id?: string | null
          id?: string
          notes?: string | null
          semester?: number | null
          weekly_hours?: number
        }
        Relationships: [
          {
            foreignKeyName: "workload_assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workload_assignments_faculty_profile_id_fkey"
            columns: ["faculty_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_leave: {
        Args: {
          _attachment?: string
          _end: string
          _reason: string
          _start: string
          _type: string
        }
        Returns: string
      }
      cancel_leave: { Args: { _id: string }; Returns: undefined }
      current_user_department: { Args: never; Returns: string }
      current_user_role: { Args: never; Returns: string }
      init_leave_balances: { Args: { _year: number }; Returns: number }
      is_admin: { Args: never; Returns: boolean }
      is_hod: { Args: never; Returns: boolean }
      is_principal: { Args: never; Returns: boolean }
      review_leave: {
        Args: { _comment?: string; _decision: string; _id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
