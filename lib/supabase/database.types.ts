// Generated from the local Supabase stack. Review and typecheck before committing.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      finance_budget_allocations: {
        Row: {
          budget_id: string;
          category_id: string;
          category_label: string;
          limit_paise: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          budget_id: string;
          category_id: string;
          category_label: string;
          limit_paise: number;
          user_id?: string;
        };
        Update: {
          budget_id?: string;
          category_id?: string;
          category_label?: string;
          limit_paise?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_budget_allocations_user_id_budget_id_fkey";
            columns: ["user_id", "budget_id"];
            isOneToOne: false;
            referencedRelation: "finance_budgets";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      finance_budgets: {
        Row: {
          id: string;
          limit_paise: number;
          month: string;
          revision: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          limit_paise: number;
          month: string;
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          id?: string;
          limit_paise?: number;
          month?: string;
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_budgets_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "finance_configuration";
            referencedColumns: ["user_id"];
          },
        ];
      };
      finance_configuration: {
        Row: {
          configuration: NonNullable<Json>;
          contract_version: number;
          revision: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          configuration: NonNullable<Json>;
          contract_version?: number;
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          configuration?: NonNullable<Json>;
          contract_version?: number;
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      finance_transactions: {
        Row: {
          amount: number;
          category: string;
          category_id: string | null;
          contract_version: number;
          created_at: string;
          date: string;
          id: string;
          method: string;
          note: string;
          revision: number;
          subcategory_id: string | null;
          subcategory_label: string | null;
          title: string;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category: string;
          category_id?: string | null;
          contract_version?: number;
          created_at?: string;
          date: string;
          id?: string;
          method: string;
          note?: string;
          revision?: number;
          subcategory_id?: string | null;
          subcategory_label?: string | null;
          title: string;
          type: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          category?: string;
          category_id?: string | null;
          contract_version?: number;
          created_at?: string;
          date?: string;
          id?: string;
          method?: string;
          note?: string;
          revision?: number;
          subcategory_id?: string | null;
          subcategory_label?: string | null;
          title?: string;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_transactions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "finance_configuration";
            referencedColumns: ["user_id"];
          },
        ];
      };
      finance_wealth_items: {
        Row: {
          archived: boolean;
          close_operation_id: string | null;
          closed_on: string | null;
          created_at: string;
          currency: string;
          id: string;
          item_group: string;
          kind: string;
          name: string;
          revision: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived?: boolean;
          close_operation_id?: string | null;
          closed_on?: string | null;
          created_at?: string;
          currency?: string;
          id: string;
          item_group: string;
          kind: string;
          name: string;
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          archived?: boolean;
          close_operation_id?: string | null;
          closed_on?: string | null;
          created_at?: string;
          currency?: string;
          id?: string;
          item_group?: string;
          kind?: string;
          name?: string;
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_wealth_items_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "finance_configuration";
            referencedColumns: ["user_id"];
          },
        ];
      };
      finance_wealth_observations: {
        Row: {
          amount_paise: number;
          created_at: string;
          id: string;
          item_id: string;
          note: string;
          observation_id: string;
          revision: number;
          user_id: string;
          valuation_date: string;
        };
        ComputedFields: never;
        Insert: {
          amount_paise: number;
          created_at?: string;
          id: string;
          item_id: string;
          note?: string;
          observation_id: string;
          revision: number;
          user_id?: string;
          valuation_date: string;
        };
        Update: {
          amount_paise?: number;
          created_at?: string;
          id?: string;
          item_id?: string;
          note?: string;
          observation_id?: string;
          revision?: number;
          user_id?: string;
          valuation_date?: string;
        };
        Relationships: [
          {
            foreignKeyName: "finance_wealth_observations_user_id_item_id_fkey";
            columns: ["user_id", "item_id"];
            isOneToOne: false;
            referencedRelation: "finance_wealth_items";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      finance_budget_copy_preview: { Args: { p_month: string }; Returns: Json };
      finance_budget_month: { Args: { p_month: string }; Returns: Json };
      finance_summary: { Args: { p_month: string }; Returns: Json };
      finance_taxonomy_breakdown: { Args: { p_month: string }; Returns: Json };
      finance_taxonomy_usage: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      finance_usage: { Args: Record<PropertyKey, never>; Returns: Json };
      finance_wealth_history: {
        Args: {
          p_before_date?: string;
          p_before_revision?: number;
          p_item_id: string;
          p_limit?: number;
        };
        Returns: Json;
      };
      finance_wealth_snapshot: {
        Args: {
          p_after?: string;
          p_as_of: string;
          p_include_archived?: boolean;
          p_limit?: number;
        };
        Returns: Json;
      };
      finance_wealth_trend: {
        Args: { p_count?: number; p_end_month: string };
        Returns: Json;
      };
      finance_write_budget: {
        Args: {
          p_ack_excluded: boolean;
          p_allocations: Json;
          p_configuration_revision: number;
          p_confirm_past: boolean;
          p_id: string;
          p_limit: number;
          p_month: string;
          p_operation: string;
          p_replace: boolean;
          p_revision: number;
          p_source_id: string;
          p_source_revision: number;
        };
        Returns: Json;
      };
      finance_write_wealth: {
        Args: { p_item_id: string; p_operation: string; p_payload: Json };
        Returns: Json;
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

export type TransactionRow =
  Database["public"]["Tables"]["finance_transactions"]["Row"];
export type ConfigurationRow =
  Database["public"]["Tables"]["finance_configuration"]["Row"];
