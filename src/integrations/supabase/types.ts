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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      concentrateurs: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      dossier_avoirs: {
        Row: {
          applique_rac: boolean
          created_at: string
          date_avoir: string
          dossier_id: string
          facture_reference: string
          id: string
          montant: number
          reference: string
          source: string
        }
        ComputedFields: never
        Insert: {
          applique_rac?: boolean
          created_at?: string
          date_avoir: string
          dossier_id: string
          facture_reference?: string
          id?: string
          montant: number
          reference: string
          source?: string
        }
        Update: {
          applique_rac?: boolean
          created_at?: string
          date_avoir?: string
          dossier_id?: string
          facture_reference?: string
          id?: string
          montant?: number
          reference?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "dossier_avoirs_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      dossier_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          dossier_id: string
          id: string
          new_status: Database["public"]["Enums"]["dossier_status"]
          old_status: Database["public"]["Enums"]["dossier_status"] | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          dossier_id: string
          id?: string
          new_status: Database["public"]["Enums"]["dossier_status"]
          old_status?: Database["public"]["Enums"]["dossier_status"] | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          dossier_id?: string
          id?: string
          new_status?: Database["public"]["Enums"]["dossier_status"]
          old_status?: Database["public"]["Enums"]["dossier_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "dossier_history_changed_by_profile_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dossier_history_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      dossier_notes: {
        Row: {
          author_id: string | null
          content: string
          created_at: string
          dossier_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          content: string
          created_at?: string
          dossier_id: string
          id?: string
        }
        Update: {
          author_id?: string | null
          content?: string
          created_at?: string
          dossier_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dossier_notes_author_profile_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dossier_notes_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      dossier_paiements: {
        Row: {
          created_at: string
          created_by: string | null
          date_paiement: string
          dossier_id: string
          id: string
          methode: string
          montant: number
          note: string
          part: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date_paiement?: string
          dossier_id: string
          id?: string
          methode?: string
          montant?: number
          note?: string
          part?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date_paiement?: string
          dossier_id?: string
          id?: string
          methode?: string
          montant?: number
          note?: string
          part?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dossier_paiements_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      dossiers: {
        Row: {
          appeler_mutuelle: boolean
          avoir_commercial: number | null
          client_nom: string
          client_prenom: string
          concentrateur: string
          cotation_recue_at: string | null
          created_at: string
          created_by: string | null
          date_accord: string | null
          facture_client: boolean
          facture_client_at: string | null
          facture_cosium: boolean
          facture_cosium_at: string | null
          id: string
          last_status_change_at: string
          montant_devis: number
          montant_pec: number | null
          montant_ss: number | null
          mutuelle: string
          paiement_client_recu: boolean
          paiement_client_recu_at: string | null
          paiement_mutuelle_recu: boolean
          paiement_mutuelle_recu_at: string | null
          paiement_recu: boolean
          paiement_recu_at: string | null
          pec_a_demander_le: string | null
          pec_demande_at: string | null
          probleme: boolean
          remboursement_attendu: number | null
          reste_a_charge: number | null
          reste_a_charge_payment_method: string | null
          status: Database["public"]["Enums"]["dossier_status"]
          telephone: string
          transmis_mutuelle: boolean
          transmis_mutuelle_at: string | null
          type_dossier: string
          type_verres: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appeler_mutuelle?: boolean
          avoir_commercial?: number | null
          client_nom: string
          client_prenom: string
          concentrateur?: string
          cotation_recue_at?: string | null
          created_at?: string
          created_by?: string | null
          date_accord?: string | null
          facture_client?: boolean
          facture_client_at?: string | null
          facture_cosium?: boolean
          facture_cosium_at?: string | null
          id?: string
          last_status_change_at?: string
          montant_devis?: number
          montant_pec?: number | null
          montant_ss?: number | null
          mutuelle?: string
          paiement_client_recu?: boolean
          paiement_client_recu_at?: string | null
          paiement_mutuelle_recu?: boolean
          paiement_mutuelle_recu_at?: string | null
          paiement_recu?: boolean
          paiement_recu_at?: string | null
          pec_a_demander_le?: string | null
          pec_demande_at?: string | null
          probleme?: boolean
          remboursement_attendu?: number | null
          reste_a_charge?: number | null
          reste_a_charge_payment_method?: string | null
          status?: Database["public"]["Enums"]["dossier_status"]
          telephone?: string
          transmis_mutuelle?: boolean
          transmis_mutuelle_at?: string | null
          type_dossier?: string
          type_verres?: string
          updated_at?: string
        }
        Update: {
          appeler_mutuelle?: boolean
          avoir_commercial?: number | null
          client_nom?: string
          client_prenom?: string
          concentrateur?: string
          cotation_recue_at?: string | null
          created_at?: string
          created_by?: string | null
          date_accord?: string | null
          facture_client?: boolean
          facture_client_at?: string | null
          facture_cosium?: boolean
          facture_cosium_at?: string | null
          id?: string
          last_status_change_at?: string
          montant_devis?: number
          montant_pec?: number | null
          montant_ss?: number | null
          mutuelle?: string
          paiement_client_recu?: boolean
          paiement_client_recu_at?: string | null
          paiement_mutuelle_recu?: boolean
          paiement_mutuelle_recu_at?: string | null
          paiement_recu?: boolean
          paiement_recu_at?: string | null
          pec_a_demander_le?: string | null
          pec_demande_at?: string | null
          probleme?: boolean
          remboursement_attendu?: number | null
          reste_a_charge?: number | null
          reste_a_charge_payment_method?: string | null
          status?: Database["public"]["Enums"]["dossier_status"]
          telephone?: string
          transmis_mutuelle?: boolean
          transmis_mutuelle_at?: string | null
          type_dossier?: string
          type_verres?: string
          updated_at?: string
        }
        Relationships: []
      }
      dossiers_import_staging: {
        Row: {
          a_regler_papiers: number | null
          client_nom: string
          client_prenom: string
          created_at: string
          date_achat: string | null
          decision: string
          id: string
          imported_at: string | null
          imported_dossier_id: string | null
          match_candidates: Json | null
          matched_dossier_id: string | null
          mutuelle: string | null
          paye: string | null
          rac: number | null
          raw: Json | null
          raw_nom_prenom: string
          rbsmt_attente: number | null
          source_row: number
          tp_facture: string | null
          tp_status: string | null
          type_dossier: string
          type_reglement: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          a_regler_papiers?: number | null
          client_nom: string
          client_prenom: string
          created_at?: string
          date_achat?: string | null
          decision?: string
          id?: string
          imported_at?: string | null
          imported_dossier_id?: string | null
          match_candidates?: Json | null
          matched_dossier_id?: string | null
          mutuelle?: string | null
          paye?: string | null
          rac?: number | null
          raw?: Json | null
          raw_nom_prenom: string
          rbsmt_attente?: number | null
          source_row: number
          tp_facture?: string | null
          tp_status?: string | null
          type_dossier?: string
          type_reglement?: string | null
          updated_at?: string
        }
        Update: {
          a_regler_papiers?: number | null
          client_nom?: string
          client_prenom?: string
          created_at?: string
          date_achat?: string | null
          decision?: string
          id?: string
          imported_at?: string | null
          imported_dossier_id?: string | null
          match_candidates?: Json | null
          matched_dossier_id?: string | null
          mutuelle?: string | null
          paye?: string | null
          rac?: number | null
          raw?: Json | null
          raw_nom_prenom?: string
          rbsmt_attente?: number | null
          source_row?: number
          tp_facture?: string | null
          tp_status?: string | null
          type_dossier?: string
          type_reglement?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dossiers_import_staging_imported_dossier_id_fkey"
            columns: ["imported_dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dossiers_import_staging_matched_dossier_id_fkey"
            columns: ["matched_dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          dossier_id: string | null
          id: string
          read_at: string | null
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          dossier_id?: string | null
          id?: string
          read_at?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          dossier_id?: string | null
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_dossier_id_fkey"
            columns: ["dossier_id"]
            isOneToOne: false
            referencedRelation: "dossiers"
            referencedColumns: ["id"]
          },
        ]
      }
      mutuelle_credentials: {
        Row: {
          contact: string
          created_at: string
          created_by: string | null
          id: string
          mutuelle: string
          notes: string
          password: string
          site_url: string
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          contact?: string
          created_at?: string
          created_by?: string | null
          id?: string
          mutuelle: string
          notes?: string
          password?: string
          site_url?: string
          updated_at?: string
          username?: string
        }
        Update: {
          contact?: string
          created_at?: string
          created_by?: string | null
          id?: string
          mutuelle?: string
          notes?: string
          password?: string
          site_url?: string
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      mutuelles: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      types_verres: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_edit: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "gerante" | "employe"
      dossier_status:
        | "a_traiter"
        | "devis_envoye"
        | "en_attente"
        | "cotation_recue"
        | "accord_recu"
        | "a_modifier"
        | "verres_commandes"
        | "livre_facture"
        | "refuse"
        | "pas_de_tp"
        | "sans_suite_client"
        | "facture"
        | "transmis_mutuelle"
        | "regle"
        | "regle_partiel"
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
    Enums: {
      app_role: ["gerante", "employe"],
      dossier_status: [
        "a_traiter",
        "devis_envoye",
        "en_attente",
        "cotation_recue",
        "accord_recu",
        "a_modifier",
        "verres_commandes",
        "livre_facture",
        "refuse",
        "pas_de_tp",
        "sans_suite_client",
        "facture",
        "transmis_mutuelle",
        "regle",
        "regle_partiel",
      ],
    },
  },
} as const
