import { supabase } from "@/integrations/supabase/client";

export type LifecycleValidation = {
  valid: boolean;
  errors: string[];
};

export async function validateProjectActivation(projectId: string): Promise<LifecycleValidation> {
  const { data, error } = await supabase.rpc("validate_project_activation", {
    _project_id: projectId,
  });
  if (error) throw error;
  return data as unknown as LifecycleValidation;
}

export async function validateProjectCloseout(projectId: string): Promise<LifecycleValidation> {
  const { data, error } = await supabase.rpc("validate_project_closeout", {
    _project_id: projectId,
  });
  if (error) throw error;
  return data as unknown as LifecycleValidation;
}

export async function activateProject(projectId: string, activeStatusId: string) {
  const validation = await validateProjectActivation(projectId);
  if (!validation.valid) {
    throw new Error(validation.errors.join("; "));
  }
  const { error } = await supabase
    .from("projects")
    .update({ status_id: activeStatusId })
    .eq("id", projectId);
  if (error) throw error;
}

export async function closeProject(projectId: string, closedStatusId: string) {
  const validation = await validateProjectCloseout(projectId);
  if (!validation.valid) {
    throw new Error(validation.errors.join("; "));
  }
  const { error } = await supabase
    .from("projects")
    .update({ status_id: closedStatusId })
    .eq("id", projectId);
  if (error) throw error;
}
