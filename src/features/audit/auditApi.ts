import { baseApi } from "@/features/api/baseApi";
import { auditParams, type AuditEntry, type AuditFilter } from "./audit";

interface AuditPage {
  items: AuditEntry[];
  next_cursor: string | null;
}

export const auditApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    listAudit: b.infiniteQuery<AuditPage, AuditFilter, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (last) => last.next_cursor },
      query: ({ queryArg, pageParam }) => ({ url: "/audit", params: auditParams(queryArg, pageParam) }),
    }),
  }),
});

export const { useListAuditInfiniteQuery } = auditApi;
