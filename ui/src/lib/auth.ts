import { configureAuth } from "../../vendor/ward/ward-auth-react.js";
import { withBase } from "./base";

configureAuth({ basePath: withBase("/api/auth") });

export {
  useChangePassword,
  useLogin,
  useLogout,
  useRenameUser,
  useSession,
  useSignInForm,
  useSetLocalPassword,
  useWardLink,
  useWardSignIn,
  useWardSignOut,
  useWardUnlink,
} from "../../vendor/ward/ward-auth-react.js";
export type { AuthError } from "../../vendor/ward/ward-auth-react.js";
