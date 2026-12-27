import type { LoanRpcFunctions } from "./loans-contract";
import type { Database as GeneratedDatabase } from "./database.types";
export type { Json } from "./database.types";
type Functions = GeneratedDatabase["public"]["Functions"];
type BudgetWrite = Functions["finance_write_budget"];
// PostgreSQL signatures do not declare argument nullability. Typegen infers
// required non-defaulted arguments as non-null, while this operation-dispatched
// RPC deliberately requires null for unused fields. Keep generated output intact
// and narrowly describe only the four SQL-reviewed nullable scalar arguments.
type BudgetArgs = BudgetWrite["Args"];
type NullableBudgetArgs = Omit<
  BudgetArgs,
  "p_month" | "p_limit" | "p_source_id" | "p_source_revision"
> & {
  p_month: BudgetArgs["p_month"] | null;
  p_limit: BudgetArgs["p_limit"] | null;
  p_source_id: BudgetArgs["p_source_id"] | null;
  p_source_revision: BudgetArgs["p_source_revision"] | null;
};
export type Database = Omit<GeneratedDatabase, "public"> & {
  public: Omit<GeneratedDatabase["public"], "Functions"> & {
    Functions: Omit<Functions, "finance_write_budget"> &
      LoanRpcFunctions & {
        finance_write_budget: Omit<BudgetWrite, "Args"> & {
          Args: NullableBudgetArgs;
        };
      };
  };
};
