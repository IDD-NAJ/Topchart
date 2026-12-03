"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import QRCode from "qrcode";
import { startRegistration, startAuthentication } from "@simplewebauthn/browser";
import { ShieldCheck, KeyRound, Smartphone, Download, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionForm, DataList, Field, LoadingOrError, platformFetch, platformPost } from "./shared";

export function SecurityCenter() {
  const { data, error, isLoading, mutate } = useSWR("/api/account/security", platformFetch, { shouldRetryOnError: false });
  const [password, setPassword] = useState(""), [code, setCode] = useState(""), [enrollment, setEnrollment] = useState<{ secret: string; uri: string } | null>(null), [qr, setQr] = useState(""), [recovery, setRecovery] = useState<string[]>([]), [message, setMessage] = useState(""), [actionError, setActionError] = useState("");
  useEffect(() => { let cancelled = false; if (enrollment) QRCode.toDataURL(enrollment.uri).then(value => { if (!cancelled) setQr(value); }); return () => { cancelled = true; }; }, [enrollment]);
  const update = () => { setPassword(""); setCode(""); mutate(); window.dispatchEvent(new Event("platform:preferences")); };
  const perform = async (action: string, body: Record<string, unknown> = {}) => { setActionError(""); setMessage(""); try { const result = await platformPost("/api/account/security", { action, ...body }); setMessage("Security settings updated."); update(); return result; } catch (failure) { setActionError(failure instanceof Error ? failure.message : "Action failed"); return null; } };
  const passkey = async (registration: boolean) => {
    setActionError("");
    try {
      const begin = await platformPost("/api/account/security", { action: "passkey.options", registration, password });
      const response = registration ? await startRegistration({ optionsJSON: begin.options }) : await startAuthentication({ optionsJSON: begin.options });
      await platformPost("/api/account/security", { action: "passkey.verify", registration, challengeId: begin.challengeId, response, label: "Personal passkey" });
      setMessage(registration ? "Passkey registered." : "Identity confirmed for this session."); update();
    } catch (failure) { setActionError(failure instanceof Error ? failure.message : "Passkey verification could not complete"); }
  };
  const exportCodes = () => { const blob = new Blob(["Topchart recovery codes — keep private. Each code works once.\n\n" + recovery.join("\n")], { type: "text/plain" }); const url = URL.createObjectURL(blob), link = document.createElement("a"); link.href = url; link.download = "topchart-recovery-codes.txt"; link.click(); URL.revokeObjectURL(url); };
  return <div className="space-y-6"><header><p className="text-sm font-semibold text-primary">Account protection</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Security & devices</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Confirm sensitive changes, protect your sign-ins, and sign out devices you no longer use. Administrators must verify every new session.</p></header>
    <LoadingOrError loading={isLoading} error={error} retry={() => mutate()} />
    {data && <>
      <div className="grid gap-4 sm:grid-cols-3">{[
        [ShieldCheck, "Session verification", data.state.mfaVerified ? "Verified" : "Verification needed"], [KeyRound, "Security methods", `${data.passkeys.length} passkey(s) · ${data.authenticatorEnabled ? "authenticator on" : "authenticator off"}`], [Smartphone, "Signed-in devices", String(data.sessions.length)],
      ].map(([Icon, title, value], index) => { const Symbol = Icon as typeof ShieldCheck; return <div key={index} className="rounded-2xl border bg-card p-5"><Symbol className="mb-4 size-5 text-primary" /><p className="text-sm text-muted-foreground">{title as string}</p><p className="mt-2 font-semibold">{value as string}</p></div>; })}</div>
      {data.state.mfaRequired && !data.state.mfaVerified && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">Complete a verification below before accessing purchases or administration. If this is your first visit, add an authenticator or passkey.</p>}
      {data.state.role && data.state.mfaVerified && <Button asChild><Link href="/admin/control">Open administration</Link></Button>}
      {data.state.elevated && <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">Your identity is confirmed for sensitive actions for up to 15 minutes.</p>}
      {actionError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-900">{actionError}</p>}{message && <p role="status" className="text-sm text-emerald-800">{message}</p>}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <ActionForm title="Confirm your identity" button="Confirm identity" submit={() => platformPost("/api/account/security", { action: data.state.mfaRequired ? "verify" : "reauthenticate", password, code })} onDone={update}>
          {data.state.mfaRequired ? <Field label="Authenticator or recovery code" name="verify-code" value={code} onChange={setCode} /> : <Field label="Current password" name="verify-password" type="password" value={password} onChange={setPassword} />}
          <p className="text-sm leading-6 text-muted-foreground">Use a code once. If you just used an authenticator code, wait for its next code before verifying again.</p>
          {data.passkeys.length > 0 && <Button type="button" variant="outline" onClick={() => passkey(false)}><KeyRound className="mr-2 size-4" />Use a passkey instead</Button>}
        </ActionForm>
        <section className="rounded-2xl border bg-card p-5 sm:p-6"><h2 className="text-lg font-semibold">Add a security method</h2><p className="my-4 text-sm leading-6 text-muted-foreground">Sign in within the last five minutes, enter your current password, or confirm your identity above before adding a method.</p><div className="space-y-4"><Field label="Current password (if needed)" name="enrollment-password" type="password" value={password} onChange={setPassword} required={false} /><div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => passkey(true)}><KeyRound className="mr-2 size-4" />Add passkey</Button>{!data.authenticatorEnabled && <Button variant="outline" onClick={async () => { const result = await perform("totp.begin", { password }); if (result) setEnrollment({ secret: result.secret, uri: result.uri }); }}><Smartphone className="mr-2 size-4" />Set up authenticator</Button>}</div></div></section>
      </div>
      {enrollment && <ActionForm title="Finish authenticator setup" button="Enable verification" submit={() => platformPost("/api/account/security", { action: "totp.finish", code })} onDone={result => { setRecovery(result.recoveryCodes); setEnrollment(null); setQr(""); update(); }}><p className="text-sm">Scan this QR code with your authenticator app. Keep the setup key private.</p>{qr && <img src={qr} alt="Authenticator setup QR code" width={200} height={200} />}<p className="break-all rounded-lg bg-muted p-3 font-mono text-sm">{enrollment.secret}</p><Field label="Six-digit code" name="setup-code" value={code} onChange={setCode} /></ActionForm>}
      {recovery.length > 0 && <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6"><h2 className="text-lg font-semibold">Save your recovery codes now</h2><p className="my-3 text-sm">Each code works once. These codes will not be displayed again after you leave this page.</p><ul className="my-5 grid gap-2 font-mono text-sm sm:grid-cols-2">{recovery.map(value => <li key={value}>{value}</li>)}</ul><div className="flex flex-wrap gap-3"><Button onClick={exportCodes}><Download className="mr-2 size-4" />Download codes</Button><Button variant="outline" onClick={() => setRecovery([])}>I saved my codes</Button></div></section>}
      <section className="space-y-4"><h2 className="text-lg font-semibold">Registered passkeys</h2><DataList rows={data.passkeys} columns={["label","created_at"]} actions={row => <Button size="sm" variant="outline" onClick={() => { if (window.confirm("Remove this passkey?")) perform("factor.remove", { passkeyId: row.id }); }}>Remove</Button>} /><div className="flex flex-wrap gap-3"><Button variant="outline" disabled={!data.state.mfaEnabled} onClick={async () => { if (!window.confirm("Replace all recovery codes? Existing codes will stop working.")) return; const result = await perform("recovery.replace"); if (result) setRecovery(result.recoveryCodes); }}>Replace recovery codes</Button>{data.authenticatorEnabled && <Button variant="outline" onClick={() => { if (window.confirm("Remove authenticator verification?")) perform("factor.remove"); }}>Remove authenticator</Button>}</div><p className="text-xs text-muted-foreground">{data.recoveryCodesRemaining} unused recovery codes. Administrators must retain at least one verification method.</p></section>
      <section className="space-y-4"><h2 className="text-lg font-semibold">Active sessions</h2><DataList rows={data.sessions.map((row: any) => ({ ...row, device: row.device + (row.current ? " · this device" : "") }))} columns={["device","created_at","last_seen_at","expires_at"]} actions={row => <Button size="sm" variant="outline" onClick={async () => { if (!window.confirm(row.current ? "Sign out this device?" : "Sign out this session?")) return; const result = await perform("session.revoke", { id: row.id }); if (result && row.current) window.location.assign("/login"); }}><LogOut className="mr-2 size-3" />Sign out</Button>} /></section>
      <section className="space-y-4"><h2 className="text-lg font-semibold">Account activity</h2><DataList rows={data.events} columns={["title","severity","created_at"]} actions={row => !row.read_at && <Button size="sm" variant="ghost" onClick={() => perform("event.read", { id: row.id })}>Mark read</Button>} /></section>
    </>}
  </div>;
}
