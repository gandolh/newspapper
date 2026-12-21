import { describe, expect, it } from "vitest";
import { accountMessage, loginMessage, sessionReasonMessage, wardSignInMessage } from "./messages";

describe("the sign-in words", () => {
  it("are the shared set: a login code", () => {
    expect(loginMessage({ code: "invalid_credentials" })).toBe("Wrong username or password.");
  });

  it("carry the app's name in an account code", () => {
    expect(accountMessage({ code: "no_local_password" })).toMatch(/newspapper password first/);
  });

  it("read a sign-in cancelled at Ward as cancelled", () => {
    expect(wardSignInMessage({ code: "cancelled" })).toBe("Sign-in cancelled.");
  });

  it("say nothing for a session reason that needs no words", () => {
    expect(sessionReasonMessage("session_check_failed")).toBeNull();
  });
});
