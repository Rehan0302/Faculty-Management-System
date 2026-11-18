import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export function initials(name?: string | null) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export function useAvatarUrl(path?: string | null) {
  return useQuery({
    queryKey: ["avatar-url", path],
    enabled: !!path,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.storage.from("avatars").createSignedUrl(path!, 3600);
      return data?.signedUrl ?? null;
    },
  }).data;
}

export function UserAvatar({
  name,
  path,
  className,
}: {
  name?: string | null | undefined;
  path?: string | null | undefined;
  className?: string | undefined;
}) {
  const url = useAvatarUrl(path);
  return (
    <Avatar className={cn("h-9 w-9", className)}>
      {url ? <AvatarImage src={url} alt={name ?? ""} className="object-cover" /> : null}
      <AvatarFallback className="bg-primary-soft text-xs font-bold text-accent-foreground">
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
