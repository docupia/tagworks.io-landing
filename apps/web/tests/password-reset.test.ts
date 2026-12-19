import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  ALLOWED_DESTINATIONS,
  forgotPasswordPathFor,
  RESET_PASSWORD_PATH,
  resetPasswordPathFor,
} from "../lib/auth-destinations";

test("password reset screens keep only known destinations", () => {
  assert.equal(forgotPasswordPathFor("/hosting"), "/account/forgot-password");
  assert.equal(forgotPasswordPathFor("/notes"), "/account/forgot-password?next=%2Fnotes");
  assert.equal(forgotPasswordPathFor("https://evil.example"), "/account/forgot-password");
  assert.equal(resetPasswordPathFor(""), RESET_PASSWORD_PATH);
  assert.equal(resetPasswordPathFor("/hosting/billing"), `${RESET_PASSWORD_PATH}?next=%2Fhosting%2Fbilling`);
  assert.equal(resetPasswordPathFor("//evil.example"), RESET_PASSWORD_PATH);
});

test("the auth callback may land on the new-password screen", () => {
  assert.ok(ALLOWED_DESTINATIONS.has(RESET_PASSWORD_PATH));
});

test("the login screen links to password reset", () => {
  const login = readFileSync(join(__dirname, "..", "app", "account", "login", "page.tsx"), "utf8");
  assert.match(login, /forgotPasswordPathFor\(next\)/);
  assert.match(login, /Forgot your password\?/);
});
