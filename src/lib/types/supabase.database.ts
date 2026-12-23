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
      categories: {
        Row: {
          archived: boolean;
          created_at: string;
          id: string;
          name: string;
          parent_id: string | null;
          user_id: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      bill_marks: {
        Row: {
          bill_id: string;
          due_on: string;
          receipt_id: string | null;
          transaction_id: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'bill_marks_bill_id_fkey';
            columns: ['bill_id'];
            isOneToOne: false;
            referencedRelation: 'bills';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bill_marks_transaction_id_fkey';
            columns: ['transaction_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bill_marks_receipt_id_fkey';
            columns: ['receipt_id'];
            isOneToOne: false;
            referencedRelation: 'receipts';
            referencedColumns: ['id'];
          },
        ];
      };
      bills: {
        Row: {
          amount_minor: number;
          category_id: string | null;
          created_at: string;
          every: string;
          id: string;
          name: string;
          starts_on: string;
          updated_at: string;
          user_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      budgets: {
        Row: {
          amount_minor: number | null;
          category_id: string | null;
          from_month: string;
          updated_at: string;
          user_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      category_memory: {
        Row: {
          always: boolean;
          category_id: string;
          key: string;
          kind: string;
          label: string;
          updated_at: string;
          user_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      receipt_items: {
        Row: {
          amount_minor: number;
          category_id: string;
          discount_minor: number | null;
          omitted: boolean;
          original_title: string | null;
          position: number;
          quantity: number | null;
          receipt_id: string;
          title: string;
          unit: string | null;
          unit_price: number | null;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'receipt_items_receipt_id_fkey';
            columns: ['receipt_id'];
            isOneToOne: false;
            referencedRelation: 'receipts';
            referencedColumns: ['id'];
          },
        ];
      };
      receipts: {
        Row: {
          created_at: string;
          id: string;
          payload_hash: string;
          scan_id: string | null;
          transaction_id: string;
          updated_at: string;
          user_id: string;
          version: number;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'receipts_transaction_id_fkey';
            columns: ['transaction_id'];
            isOneToOne: true;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'receipts_scan_id_fkey';
            columns: ['scan_id'];
            isOneToOne: true;
            referencedRelation: 'scans';
            referencedColumns: ['id'];
          },
        ];
      };
      scans: {
        Row: {
          attempts: number;
          created_at: string;
          error_code: string | null;
          extraction: Json | null;
          id: string;
          image_hash: string;
          image_path: string;
          model: string | null;
          status: string;
          updated_at: string;
          usage: Json | null;
          user_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      transaction_allocations: {
        Row: {
          amount_minor: number;
          category_id: string;
          transaction_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'transaction_allocations_transaction_id_fkey';
            columns: ['transaction_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
        ];
      };
      transactions: {
        Row: {
          amount_minor: number;
          created_at: string;
          currency: string;
          id: string;
          kind: string;
          merchant: string;
          note: string | null;
          purchase_date: string;
          purchase_time: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          full_name: string | null;
          id: string;
          investing: boolean;
          weekly_amount: boolean;
          updated_at: string | null;
          username: string | null;
        };
        Insert: {
          avatar_url?: string | null;
          full_name?: string | null;
          id: string;
          investing?: boolean;
          weekly_amount?: boolean;
          updated_at?: string | null;
          username?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          full_name?: string | null;
          id?: string;
          investing?: boolean;
          weekly_amount?: boolean;
          updated_at?: string | null;
          username?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      save_receipt: { Args: { p_receipt: Json }; Returns: Json };
      save_category: {
        Args: {
          p_id: string | null;
          p_name: string;
          p_parent_id: string | null;
          p_archived: boolean;
        };
        Returns: string;
      };
      save_budget: {
        Args: {
          p_category_id: string | null;
          p_month: string;
          p_amount_minor: number | null;
        };
        Returns: undefined;
      };
      save_income: {
        Args: {
          p_id: string;
          p_source: string;
          p_date: string;
          p_amount_minor: number;
        };
        Returns: undefined;
      };
      save_bill: {
        Args: {
          p_id: string;
          p_name: string;
          p_amount_minor: number;
          p_category_id: string;
          p_every: string;
          p_starts_on: string;
        };
        Returns: undefined;
      };
      delete_bill: { Args: { p_id: string }; Returns: undefined };
      accept_bill: {
        Args: { p_bill_id: string; p_due_on: string; p_receipt: Json };
        Returns: undefined;
      };
      skip_bill: {
        Args: { p_bill_id: string; p_due_on: string; p_skipped: boolean };
        Returns: undefined;
      };
      save_investment: {
        Args: {
          p_id: string;
          p_name: string;
          p_date: string;
          p_amount_minor: number;
        };
        Returns: undefined;
      };
      delete_investment: { Args: { p_id: string }; Returns: undefined };
      save_investment_plan: {
        Args: {
          p_id: string;
          p_name: string;
          p_amount_minor: number;
          p_every: string;
          p_starts_on: string;
        };
        Returns: undefined;
      };
      accept_investment: {
        Args: {
          p_bill_id: string;
          p_due_on: string;
          p_id: string;
          p_name: string;
          p_date: string;
          p_amount_minor: number;
        };
        Returns: undefined;
      };
      undo_bill_payment: {
        Args: { p_bill_id: string; p_due_on: string };
        Returns: undefined;
      };
      discard_scan: { Args: { p_id: string }; Returns: string | null };
      delete_income: { Args: { p_id: string }; Returns: undefined };
      remember_categories: { Args: { p_entries: Json }; Returns: undefined };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DefaultSchema = Database[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof (Database[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        Database[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? (Database[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      Database[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof Database },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof Database[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
  ? Database[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
