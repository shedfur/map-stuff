import { isLocalDemo } from "../lib/dbConnect";
import { cookies } from "next/headers";
import AdminPanel from "./AdminPanel";
import { ADMIN_SESSION_COOKIE, isAdminCookieValid } from "../lib/adminAuth";

export default function AdminPage() {
  const adminCookie = cookies().get(ADMIN_SESSION_COOKIE)?.value;
  const isAuthed = isAdminCookieValid(adminCookie);

  return (
    <>
      {isLocalDemo && (
        <div style={{ padding: 12, background: "#fff2cc" }}>
          Local demo · Changes are saved only on this computer.
        </div>
      )}
      <AdminPanel initialIsAuthed={isAuthed} />
    </>
  );
}
