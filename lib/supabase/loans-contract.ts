/** Reviewed additive RPC signatures for schema1.4.0/rev5.
 * Not generated output: retain database.types.ts until local Supabase typegen is available.
 * Only RPCs are consumed; no client table-DML contract is introduced.
 */
import type { Json } from "./database.types";
export type LoanRpcFunctions = {
  finance_loans_list: {
    Args: {
      p_direction?: string;
      p_status?: string;
      p_search?: string;
      p_limit?: number;
      p_after?: string;
    };
    Returns: Json;
  };
  finance_loan_detail: {
    Args: { p_loan_id: string; p_page?: number };
    Returns: Json;
  };
  finance_write_loan: {
    Args: { p_operation: string; p_loan_id: string; p_payload: Json };
    Returns: Json;
  };
};
