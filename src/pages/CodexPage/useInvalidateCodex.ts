import { useQueryClient } from '@tanstack/react-query';

export function useInvalidateCodex() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['codex-categories'] });
    void queryClient.invalidateQueries({ queryKey: ['codex-index'] });
    void queryClient.invalidateQueries({ queryKey: ['codex-entry'] });
    void queryClient.invalidateQueries({ queryKey: ['codex-search'] });
  };
}
