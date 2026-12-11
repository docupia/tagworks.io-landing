import { redirect } from "next/navigation";

// The public username is a TagWorks Hosting setting (it goes into page addresses),
// so it is edited in Hosting's Settings since 2026-12-12.
export default function ProfilePage() {
  redirect("/hosting?settings=1#username");
}
