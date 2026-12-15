import { baseApi } from "@/features/api/baseApi";
import { userUpdated } from "@/features/auth/authSlice";
import type { Role, User } from "@/features/auth/types";

export interface CreateUserBody {
  username: string;
  display_name: string;
  role: Role;
  password: string;
}

export interface UpdateUserBody {
  display_name?: string;
  role?: Role;
  disabled?: boolean;
  password?: string;
}

export const usersApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    listUsers: b.query<User[], void>({
      query: () => "/users",
      transformResponse: (r: { items: User[] }) => r.items,
      providesTags: ["User"],
    }),
    createUser: b.mutation<User, CreateUserBody>({
      query: (body) => ({ url: "/users", method: "POST", body }),
      invalidatesTags: ["User"],
    }),
    updateUser: b.mutation<User, { id: string } & UpdateUserBody>({
      query: ({ id, ...body }) => ({ url: `/users/${id}`, method: "PATCH", body }),
      invalidatesTags: ["User"],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(userUpdated(data));
        } catch {
          // shown by the caller
        }
      },
    }),
  }),
});

export const { useListUsersQuery, useCreateUserMutation, useUpdateUserMutation } = usersApi;
