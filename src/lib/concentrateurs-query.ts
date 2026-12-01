import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const concentrateursQueryOptions = queryOptions({
  queryKey: ["concentrateurs"],
  queryFn: async () => {
    const { data, error } = await supabase.from("concentrateurs").select("id, name").order("name");
    if (error) throw error;
    return data;
  },
});