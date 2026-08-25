"use client";

import { useRouter } from "next/navigation";
import { resetIdentity, track } from "@/lib/analytics";

export default function SignOutButton() {
  const router = useRouter();
  return (
    <button
      className="btn btn-ghost"
      onClick={async () => {
        await fetch("/api/auth/signout", { method: "POST" });
        // Order matters: the event still belongs to the person who signed out,
        // and everything after it belongs to an anonymous device again.
        track("Signed Out");
        resetIdentity();
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
