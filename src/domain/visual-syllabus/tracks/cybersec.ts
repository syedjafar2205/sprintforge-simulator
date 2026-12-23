import type {
  AppliedStep,
  AppliedVisualLesson,
  IsoFloorZone,
  StageNoteCard,
  TelemetryCardSpec,
  VisualTrack,
} from "../types";

const st = (
  id: string,
  label: string,
  sub: string,
  state: AppliedStep["stages"][number]["state"],
  badge?: string
): AppliedStep["stages"][number] => ({
  id,
  label,
  sub,
  state,
  ...(badge ? { badge } : {}),
});

const tm = (
  label: string,
  value: string,
  status: TelemetryCardSpec["status"] = "ok"
): TelemetryCardSpec => ({ label, value, status });

const kv = (
  key: string,
  val: string,
  highlight = false
): AppliedStep["stateInspect"][number] => ({
  key,
  val,
  ...(highlight ? { highlight: true } : {}),
});

type StepSpec = {
  tag: AppliedStep["tag"];
  title: string;
  explanation: string;
  caption?: string;
  keyIdea: string;
  whatChanged: string[];
  notice: string;
  zones?: IsoFloorZone[];
  noteCard?: StageNoteCard;
  code: string;
  codeLang?: AppliedVisualLesson["codeLang"];
  activeLines: number[];
  packet: string;
  telemetry: TelemetryCardSpec[];
  stages: AppliedStep["stages"];
  inspect: Array<{ key: string; val: string; highlight?: boolean }>;
};

function makeCyberLesson(
  id: string,
  moduleNumber: number,
  title: string,
  codeLang: AppliedVisualLesson["codeLang"],
  runnableSnippet: string | undefined,
  steps: StepSpec[]
): AppliedVisualLesson {
  return {
    kind: "applied",
    domainKind: "cybersec",
    id,
    moduleNumber,
    title,
    codeLang,
    ...(runnableSnippet ? { runnableSnippet } : {}),
    steps: steps.map((s) => ({
      tag: s.tag,
      title: s.title,
      explanation: s.explanation,
      ...(s.caption ? { caption: s.caption } : {}),
      keyIdea: s.keyIdea,
      whatChanged: s.whatChanged,
      notice: s.notice,
      ...(s.zones ? { zones: s.zones } : {}),
      ...(s.noteCard ? { noteCard: s.noteCard } : {}),
      code: s.code,
      ...(s.codeLang ? { codeLang: s.codeLang } : {}),
      activeLines: s.activeLines,
      activePacketLabel: s.packet,
      telemetry: s.telemetry,
      stages: s.stages,
      stateInspect: s.inspect,
    })),
  };
}

export const CYBERSEC_VISUAL_TRACK: VisualTrack<AppliedVisualLesson> = {
  id: "cybersec",
  name: "Cybersecurity, Zero Trust & SOC",
  tagline:
    "Cryptography, TLS/PKI, Zero Trust, SSO/OIDC, WAF/DDoS, SIEM/SOAR/EDR, AppSec & Governance",
  color: "pink",
  modules: [
    {
      moduleNumber: 1,
      title: "Cryptography & Trust Foundations",
      lessons: [
        makeCyberLesson(
          "cy-00-what-is-cybersecurity-cia",
          1,
          "What Is Cybersecurity? Threats, Attacks & the CIA Triad",
          "python",
          `cia_triad = {
    "Confidentiality": "Only authorized people can read private data (Encryption + Auth)",
    "Integrity": "Data cannot be secretly altered in transit or DB (Signatures + Hashes)",
    "Availability": "Legitimate users can reach the app reliably (DDoS protection + Backups)",
}
for pillar, rule in cia_triad.items():
    print(f"{pillar}: {rule}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Is Cybersecurity? Protecting Apps, Data & Users From Real Threats",
              explanation:
                "Every web app like ShopFast or StudentPortal sits on the open internet where attackers probe for weak passwords, stolen tokens, tampered prices, and traffic floods. Cybersecurity builds layered defenses (Defense in Depth) so no single mistake exposes the company.",
              caption: "Public Internet Threats -> Layered Security Controls -> Protected Users & Data",
              keyIdea: "Security means protecting against unauthorized reading, silent tampering, and forced downtime.",
              whatChanged: [
                "Mapped common real-world threats against layered app defenses",
                "Verified protection across network, server, and database boundaries",
              ],
              notice: "Never rely on just ONE lock (like hiding a URL)—use authentication, encryption, and input checks together.",
              zones: [
                { id: "att", label: "Threat Vectors", fromIdx: 0, toIdx: 0, tone: "rose" },
                { id: "def", label: "Defense Layers", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "The CIA Triad at a Glance",
                kind: "cheatsheet",
                rows: [
                  { label: "Confidentiality", value: "Keep secrets private", badge: "TLS + Auth" },
                  { label: "Integrity", value: "Detect tampering", badge: "Hashes / Sign" },
                  { label: "Availability", value: "Keep service online", badge: "Rate Limit" },
                ],
              },
              code: `# Security checks every request passes before touching data:
# 1. HTTPS TLS encrypts Wi-Fi traffic (Confidentiality)
# 2. HMAC/Auth verifies user & price wasn't altered (Integrity)
# 3. Rate Limiter blocks flood bots (Availability)`,
              activeLines: [2, 3, 4],
              packet: "CIA Triad Defense",
              telemetry: [
                tm("Confidentiality", "Encrypted ✓", "ok"),
                tm("Integrity", "Tamper-Proof", "ok"),
                tm("Availability", "Rate-Limited", "ok"),
              ],
              stages: [
                st("req", "Public Request", "Arrives from internet", "done"),
                st("cia", "CIA Controls", "Encrypt · Verify · Limit", "active", "3 Pillars"),
                st("safe", "Safe Execution", "Protected data ✓", "done"),
              ],
              inspect: [
                kv("c_confidentiality", "HTTPS + Least Privilege", true),
                kv("i_integrity", "Checksums + Validation"),
                kv("a_availability", "Backups + Rate Limits"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. The CIA Triad in Action: Confidentiality, Integrity & Availability",
              explanation:
                "Confidentiality stops eavesdroppers from reading student emails on café Wi-Fi. Integrity stops a buyer from changing a ₹999 cart price to ₹1 in transit. Availability stops a botnet flood from crashing ShopFast checkout.",
              keyIdea: "Every security tool maps directly to protecting Confidentiality, Integrity, or Availability.",
              whatChanged: [
                "Blocked Wi-Fi snooping with TLS encryption (Confidentiality)",
                "Rejected tampered ₹1 checkout price on server (Integrity)",
              ],
              notice: "A backup only protects Availability if you periodically test restoring from it!",
              code: `def verify_checkout(user, item_id, qty):
    require_authenticated(user)       # Confidentiality
    real_price = db.get_price(item_id) # Integrity (ignore client price!)
    rate_limit(user.id, max_per_min=20) # Availability`,
              activeLines: [2, 3, 4],
              packet: "Auth + Server Truth + Limit",
              telemetry: [
                tm("Snooping", "Blocked (TLS)", "ok"),
                tm("Price Tamper", "Blocked (Server)", "ok"),
                tm("Bot Flood", "Blocked (Limit)", "ok"),
              ],
              stages: [
                st("c", "Auth + TLS", "Blocks eavesdroppers", "done"),
                st("i", "Server Price", "Blocks price tampering", "active", "Integrity"),
                st("a", "Rate Limiter", "Keeps checkout fast", "done"),
              ],
              inspect: [
                kv("trusted_price_source", "Server DB", true),
                kv("defense_layers", "3 Active"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Never Trust 'Security by Obscurity' or Frontend-Only Checks!",
              explanation:
                "Hiding an `/admin-secret-99` route or disabling a Delete button in React CSS does NOT stop attackers—they inspect network calls and call your API directly with `curl`. Always enforce permissions and checks on the backend server!",
              keyIdea: "Assume attackers can read all frontend code and craft any HTTP request manually.",
              whatChanged: [
                "Moved admin role enforcement from UI-hide to backend API middleware",
                "Blocked direct curl bypass attempts with HTTP 403 Forbidden",
              ],
              notice: "UI hiding is only for clean UX—real security ALWAYS lives on the server.",
              code: `# Server middleware MUST verify role on every request:
if not current_user.is_admin:
    return HttpResponse(status=403, body="Forbidden")`,
              activeLines: [2, 3],
              packet: "Server Auth Gate",
              telemetry: [
                tm("UI-Only Hide", "Bypassed in 5s!", "bad"),
                tm("Server 403 Gate", "Enforced ✓", "ok"),
                tm("Risk", "Mitigated", "ok"),
              ],
              stages: [
                st("att", "Direct curl Call", "Skips frontend UI", "error"),
                st("srv", "Backend Auth", "Checks real session role", "active", "403 Gate"),
                st("blk", "Blocked Cleanly", "Zero leak ✓", "done"),
              ],
              inspect: [
                kv("ui_only_security", "Unsafe", false),
                kv("server_enforcement", "Required", true),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-01-symmetric-asymmetric-encryption",
          1,
          "Symmetric vs Asymmetric Encryption (Start From Zero)",
          "python",
          `import hashlib
def xor_stream(data: bytes, key: bytes) -> bytes:
    return bytes(b ^ key[i % len(key)] for i, b in enumerate(data))

session_key = hashlib.sha256(b"ephemeral-session-secret").digest()
ct = xor_stream(b"transfer:100USD", session_key)
pt = xor_stream(ct, session_key)
print("Ciphertext hex:", ct.hex()[:24], "...")
print("Decrypted:", pt.decode())`,
          [
            {
              tag: "CONCEPT",
              title: "1. Symmetric Encryption (AES-GCM): Fast Shared Secret Key",
              explanation:
                "Symmetric encryption uses ONE shared secret key to encrypt and decrypt data at wire speed (>5 GB/sec). Modern AEAD ciphers like `AES-256-GCM` also attach an authentication tag so attackers cannot silently flip bits in transit.",
              caption: "Asymmetric Key Exchange (Trust) + Symmetric AES-GCM (Speed) = Secure HTTPS",
              keyIdea: "Symmetric AES-GCM is 1,000x faster than RSA, but both parties must securely obtain the key first.",
              whatChanged: [
                "AES-256-GCM encrypted payload + generated 128-bit tamper tag",
                "Hardware AES-NI encrypted multi-GB stream with near-zero CPU",
              ],
              notice: "Always use AEAD modes (`AES-256-GCM` or `ChaCha20-Poly1305`)—never ECB mode or unauthenticated CBC!",
              zones: [
                { id: "sym", label: "Symmetric Speed", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "ct", label: "Protected Output", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Symmetric vs Asymmetric vs Hybrid",
                kind: "cheatsheet",
                rows: [
                  { label: "Symmetric (AES)", value: "1 Key · 5+ GB/sec", badge: "Bulk Data" },
                  { label: "Asymmetric (ECC)", value: "Pub/Priv · Slow", badge: "Key Share" },
                  { label: "Hybrid (TLS 1.3)", value: "ECDHE + AES-GCM", badge: "Best Both" },
                ],
              },
              code: `# AES-256-GCM: confidentiality + tamper detection (AEAD)
nonce = os.urandom(12)  # MUST be unique per encryption!
ciphertext = aesgcm.encrypt(nonce, b"ledger_settlement_row", aad=b"v1")`,
              activeLines: [2, 3],
              packet: "AES-256-GCM",
              telemetry: [
                tm("Speed", "5+ GB/s", "ok"),
                tm("Mode", "AEAD GCM", "ok"),
                tm("Key Problem", "Must Share", "warn"),
              ],
              stages: [
                st("pt", "Plaintext", "Ledger Payload", "done"),
                st("aes", "AES-256-GCM", "1 Shared Key", "active", "AEAD Tag"),
                st("ct", "Ciphertext", "Tamper-Proof", "done"),
              ],
              inspect: [
                kv("cipher", "AES-256-GCM", true),
                kv("nonce_bits", "96 (unique)"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Asymmetric Encryption (ECC / RSA): Public & Private Keys",
              explanation:
                "Asymmetric cryptography creates a mathematically linked pair: anyone can encrypt using your Public Key, but ONLY your Private Key can decrypt it—solving how two strangers agree on a secret over an untrusted network.",
              keyIdea: "Public keys can be shared openly; private keys never leave the owner's HSM or server.",
              whatChanged: [
                "Client wrapped a 256-bit secret using the server's Public Key",
                "Only the server holding the matching Private Key could unwrap it",
              ],
              notice: "Elliptic Curve (`X25519`) matches 3072-bit RSA security using 10x smaller keys and faster math!",
              code: `# Asymmetric key pair: X25519 / RSA-OAEP
# Anyone encrypts with server_pub -> ONLY server_priv decrypts
wrapped_key = rsa_oaep_encrypt(server_public_key, session_key)`,
              activeLines: [2, 3],
              packet: "Public Key Wrap",
              telemetry: [
                tm("Key Share", "Solved!", "ok"),
                tm("Curve", "X25519 / ECC", "ok"),
                tm("Use Case", "Key Exchange", "ok"),
              ],
              stages: [
                st("pub", "Public Key", "Shared Openly", "done"),
                st("enc", "Key Wrap", "256-Bit Secret", "active", "Asymmetric"),
                st("prv", "Private Key", "HSM Decrypt", "done"),
              ],
              inspect: [
                kv("key_pair", "Public + Private", true),
                kv("curve", "X25519"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Hybrid Encryption & Perfect Forward Secrecy",
              explanation:
                "Real protocols like HTTPS never encrypt gigabytes with RSA/ECC. Instead, TLS 1.3 runs an ephemeral Asymmetric ECDHE exchange to agree on a fresh Symmetric AES-256 session key, giving Perfect Forward Secrecy.",
              keyIdea: "Asymmetric handles trust & key exchange; Symmetric handles high-speed encrypted data.",
              whatChanged: [
                "ECDHE handshake derived fresh ephemeral session key",
                "Past recorded traffic stays unreadable even if server key leaks later",
              ],
              notice: "Never reuse a `(Key, Nonce)` pair in AES-GCM—always generate a fresh CSPRNG nonce via `secrets.token_bytes(12)`!",
              code: `# Hybrid TLS 1.3 flow:
# 1. ECDHE (Asymmetric) -> ephemeral session_key (Forward Secrecy)
# 2. AES-256-GCM (Symmetric) -> bulk HTTP payloads fast`,
              activeLines: [2, 3],
              packet: "Hybrid TLS 1.3",
              telemetry: [
                tm("Handshake", "ECDHE", "ok"),
                tm("Bulk Stream", "AES-256-GCM", "ok"),
                tm("Forward Sec", "Guaranteed", "ok"),
              ],
              stages: [
                st("dh", "ECDHE Exch", "Ephemeral Key", "done"),
                st("sk", "Session Key", "256-bit Fresh", "active", "Forward Sec"),
                st("st", "AES-GCM Flow", "Fast HTTPS", "done"),
              ],
              inspect: [
                kv("pattern", "Hybrid Crypto", true),
                kv("forward_secrecy", "Enabled"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-02-hashing-salting-signatures",
          1,
          "Hashing, Salting & Digital Signatures",
          "python",
          `import hashlib, os, hmac
pw = b"StrongPass#2026"
salt = os.urandom(16)
dk = hashlib.scrypt(pw, salt=salt, n=16384, r=8, p=1, dklen=32)
verify = hashlib.scrypt(pw, salt=salt, n=16384, r=8, p=1, dklen=32)
print("Salt hex:", salt.hex()[:16], "Match:", hmac.compare_digest(dk, verify))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Cryptographic Hashing: One-Way Tamper Fingerprint",
              explanation:
                "A hash function (`SHA-256`) compresses any file into a fixed 256-bit digest. Flipping 1 bit in a release binary scrambles ~50% of output bits (Avalanche Effect), and you can never reverse the hash back to the original input.",
              keyIdea: "Hashing is one-way (for integrity & verification); Encryption is two-way (reversible with a key).",
              whatChanged: [
                "Computed SHA-256 digest of software artifact before publish",
                "1-byte tampering immediately mismatches expected digest",
              ],
              notice: "MD5 and SHA-1 suffer practical collision attacks—retire them completely in favor of SHA-256 or SHA-3.",
              code: `# Integrity check: 1-bit change -> totally different SHA-256
digest = hashlib.sha256(release_binary_bytes).hexdigest()
assert hmac.compare_digest(digest, expected_sha256)`,
              activeLines: [2, 3],
              packet: "SHA-256 Digest",
              telemetry: [
                tm("Reversible", "No (1-Way)", "ok"),
                tm("Algorithm", "SHA-256", "ok"),
                tm("MD5/SHA-1", "Retired", "ok"),
              ],
              stages: [
                st("in", "Input Data", "Any Length", "done"),
                st("hsh", "SHA-256", "Avalanche Mix", "active", "256-bit"),
                st("dig", "Hex Digest", "Tamper Check", "done"),
              ],
              inspect: [
                kv("function", "SHA-256", true),
                kv("reversible", "False"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Password Storage: Unique Salt + Memory-Hard KDF (Argon2id)",
              explanation:
                "Plain `SHA-256(password)` lets GPUs crack billions of passwords/sec and makes identical passwords produce identical hashes! Store every password with a unique 128-bit random Salt and memory-hard Argon2id.",
              keyIdea: "Salts defeat rainbow tables; memory-hard KDFs (Argon2id / scrypt) and slow CPU-hard KDFs (bcrypt) neutralize GPU cracking.",
              whatChanged: [
                "Unique 128-bit salt ensures identical passwords hash differently",
                "Argon2id requires 64 MB RAM per guess, crushing GPU parallelism",
              ],
              notice: "Never reuse a single global pepper/salt across all users without unique per-user salts!",
              code: `# Stored format: $argon2id$v=19$m=65536,t=3,p=1$<unique_salt>$<hash>
ph = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=1)
stored_hash = ph.hash(user_password)`,
              activeLines: [2, 3],
              packet: "Argon2id + Salt",
              telemetry: [
                tm("KDF", "Argon2id", "ok"),
                tm("Salt", "Unique 128b", "ok"),
                tm("GPU Crack", "Blocked", "ok"),
              ],
              stages: [
                st("pw", "Password", "+ 128b Salt", "done"),
                st("kdf", "Argon2id", "64MB Memory", "active", "Slow KDF"),
                st("db", "User Table", "Safe Hash Row", "done"),
              ],
              inspect: [
                kv("kdf", "Argon2id", true),
                kv("memory_mb", "64 MB"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Digital Signatures & Timing Attacks (`==`)",
              explanation:
                "Sign webhooks/releases with your Private Key (`Ed25519`) so recipients verify authenticity with your Public Key—and ALWAYS compare HMACs/signatures using constant-time `hmac.compare_digest()` so `==` doesn't leak secret bytes via microsecond timing!",
              keyIdea: "Sign with Private Key; verify with Public Key; compare secrets strictly in constant time.",
              whatChanged: [
                "Replaced `sig == expected` with `hmac.compare_digest(sig, expected)`",
                "Added 5-minute timestamp replay window on signed webhooks",
              ],
              notice: "Without a timestamp check, an attacker can replay an old valid signed webhook endlessly!",
              code: `# SAFE: constant-time comparison defeats timing side-channels
if not hmac.compare_digest(header_sig, expected_sig):
    raise HTTPException(status_code=401)`,
              activeLines: [2, 3],
              packet: "Const-Time Sign",
              telemetry: [
                tm("Timing Leak", "0 ns", "ok"),
                tm("Signature", "Ed25519", "ok"),
                tm("Replay Guard", "5m Window", "ok"),
              ],
              stages: [
                st("bad", "Raw == Check", "Leaks Bytes!", "error", "Timing Attack"),
                st("ct", "Const-Time", "compare_digest", "active", "Constant ns"),
                st("ok", "Verified", "Sender Proven", "done"),
              ],
              inspect: [
                kv("comparison", "compare_digest", true),
                kv("replay_ttl", "300s"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-03-pki-tls-certificates",
          1,
          "PKI & TLS Certificates",
          "yaml",
          `cert_chain = [
    {"role": "Leaf", "cn": "api.portal.internal", "issuer": "Int-CA", "days_left": 45},
    {"role": "Intermediate", "cn": "Int-CA", "issuer": "Root-CA", "days_left": 900},
    {"role": "Root", "cn": "Root-CA", "issuer": "Root-CA", "days_left": 3200},
]
valid = all(c["days_left"] > 0 for c in cert_chain)
print("Chain verified:", valid, "->", " -> ".join(c["cn"] for c in cert_chain))`,
          [
            {
              tag: "CONCEPT",
              title: "1. PKI Chain of Trust: Leaf -> Intermediate -> Root CA",
              explanation:
                "How does a browser know a server's public key genuinely belongs to `api.example.com` and not an attacker on public Wi-Fi? A Certificate Authority (CA) signs the Leaf certificate, chaining up to a Root CA pre-trusted in the OS Trust Store.",
              keyIdea: "PKI binds a domain identity to a public key via signed X.509 certificate chains.",
              whatChanged: [
                "Browser validated signatures from Leaf -> Intermediate -> Root CA",
                "Verified Subject Alternative Name (SAN) matches target hostname",
              ],
              notice: "Modern TLS checks SAN (`subjectAltName`), not the deprecated Common Name (`CN`) field.",
              code: `# X.509 Certificate Chain Validation
Leaf:         SAN=api.example.com  (signed by Intermediate)
Intermediate: Trusted-Int-CA       (signed by Root)
Root:         OS Trust Store       (self-signed trust anchor)`,
              activeLines: [2, 3, 4],
              packet: "X.509 Chain",
              telemetry: [
                tm("Chain", "3-Tier Valid", "ok"),
                tm("SAN Match", "Exact", "ok"),
                tm("MITM", "Blocked", "ok"),
              ],
              stages: [
                st("lf", "Leaf Cert", "api.example.com", "done"),
                st("in", "Intermediate", "Signed Leaf", "active", "Verified"),
                st("rt", "Root Store", "OS Trusted", "done"),
              ],
              inspect: [
                kv("san_host", "api.example.com", true),
                kv("chain_valid", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. TLS 1.3 1-RTT Handshake & Mutual TLS (mTLS)",
              explanation:
                "TLS 1.3 negotiates encryption in 1 round trip (ClientHello + X25519 share -> ServerHello + Cert -> encrypted HTTP) and drops weak legacy ciphers. Inside service meshes, Mutual TLS (mTLS) requires BOTH client and server to present X.509 certificates.",
              keyIdea: "TLS 1.3 secures public traffic in 1-RTT; mTLS authenticates both sides of internal service calls.",
              whatChanged: [
                "Upgraded edge gateways to TLS 1.3 with TLS 1.0/1.1 disabled",
                "Enabled mTLS + automated 30-day ACME renewal between microservices",
              ],
              notice: "Send `Strict-Transport-Security` (HSTS) headers so browsers never downgrade to plaintext HTTP.",
              code: `# Automated ACME renewal + HSTS header
renewBefore: 720h  # Auto-renew 30 days early
# Strict-Transport-Security: max-age=31536000; includeSubDomains`,
              activeLines: [2, 3],
              packet: "TLS 1.3 + mTLS",
              telemetry: [
                tm("TLS Version", "1.3 (1-RTT)", "ok"),
                tm("Service Auth", "Mutual mTLS", "ok"),
                tm("Auto-Renew", "30d Pre-Exp", "ok"),
              ],
              stages: [
                st("ch", "ClientHello", "X25519 Share", "done"),
                st("sh", "ServerHello", "Cert + mTLS", "active", "1-RTT"),
                st("ht", "HTTPS Flow", "AES-256-GCM", "done"),
              ],
              inspect: [
                kv("tls_version", "1.3", true),
                kv("mtls", "Enabled"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Expired Cert Outages & `verify=False` Bypasses",
              explanation:
                "Manual certificates inevitably expire at 2 AM and take down production—and leaving `verify=False` in Python/Node clients disables ALL certificate checks, opening wide-open MITM attacks!",
              keyIdea: "Automate 100% of cert renewals, alert at 14 days TTL, and ban `verify=False` in CI SAST.",
              whatChanged: [
                "CI Semgrep rule blocks `verify=False` and `NODE_TLS_REJECT_UNAUTHORIZED=0`",
                "Monitor pages on-call if any cert drops below 14 days remaining",
              ],
              notice: "Monitor Certificate Transparency (CT) logs to spot unauthorized certs issued for your domains.",
              code: `# BANNED in CI: requests.get(url, verify=False)
# SAFE: strict TLS verification
resp = requests.get("https://api.example.com/pay", verify=True, timeout=5)`,
              activeLines: [3],
              packet: "Strict TLS Gate",
              telemetry: [
                tm("verify=False", "0 in Repo", "ok"),
                tm("Expiry Alert", "14d Guard", "ok"),
                tm("CT Logs", "Monitored", "ok"),
              ],
              stages: [
                st("bad", "verify=False", "MITM Open!", "error", "Critical"),
                st("ci", "CI SAST Gate", "Blocks Bypass", "active", "Enforced"),
                st("ok", "Strict TLS", "Verified Only", "done"),
              ],
              inspect: [
                kv("tls_verify", "Strict True", true),
                kv("expiry_alarm", "14 days"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-04-e2ee-key-management",
          1,
          "End-to-End Encryption & Key Management",
          "python",
          `def relay_server_inspect(envelope):
    return {"sees_plaintext": "diagnosis" in envelope["ciphertext"], "bytes": len(envelope["ciphertext"])}

envelope = {"from": "dr_patel", "to": "patient_9", "ciphertext": "9f3a81c0e4b2..."}
print("Relay sees:", relay_server_inspect(envelope))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Transport Encryption (TLS) vs End-to-End Encryption (E2EE)",
              explanation:
                "Standard HTTPS encrypts data only on the wire—your load balancer and backend servers read the plaintext. In End-to-End Encryption (E2EE), sender and receiver devices hold the keys so cloud relay servers store only opaque ciphertext.",
              keyIdea: "In E2EE, the cloud server is an untrusted relay that can never read message contents.",
              whatChanged: [
                "Client device encrypted message with recipient device's public key",
                "Cloud server relays blob without holding any decryption key",
              ],
              notice: "E2EE hides content confidentiality, though metadata (who messaged whom and when) still requires protection.",
              code: `# Client-side E2EE: cloud relay never sees plaintext
cipher = encrypt_for_device(recipient_pub_key, "Lab result: normal")
api.post("/messages", {"to": "patient_9", "blob": cipher})`,
              activeLines: [2, 3],
              packet: "E2EE Opaque Blob",
              telemetry: [
                tm("Server Access", "0 Plaintext", "ok"),
                tm("Breach Impact", "Cipher Only", "ok"),
                tm("Keys Held On", "End Devices", "ok"),
              ],
              stages: [
                st("snd", "Sender App", "Encrypt Local", "done"),
                st("rly", "Cloud Relay", "Blind Storage", "active", "Zero Access"),
                st("rcv", "Receiver App", "Decrypt Local", "done"),
              ],
              inspect: [
                kv("server_readable", "False", true),
                kv("model", "Zero-Knowledge"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. 3-Tier KMS Key Hierarchy & Duty Separation",
              explanation:
                "For server-side encrypted storage, organize keys in 3 tiers: FIPS HSM Root -> Per-Tenant Key Encryption Key (KEK) -> Per-Object Data Key (DEK). Separate duties so DBAs manage backups without holding `kms:Decrypt` permission!",
              keyIdea: "Split Storage Admin from KMS Key Admin, and use per-tenant KEKs for instant crypto-shredding.",
              whatChanged: [
                "DBA role explicitly denied `kms:Decrypt`; only attested app role decrypts",
                "Per-tenant KEK enables instant GDPR erasure via crypto-shredding",
              ],
              notice: "Audit every `kms:Decrypt` spike in SIEM—sudden bulk decrypts signal credential theft or exfiltration.",
              code: `# 3-Tier KMS Hierarchy + Split Duties
HSM_Root -> wraps -> Tenant_KEK -> wraps -> Object_DEK (AES-256-GCM)
# dba_role:     { db: "Allow", kms_decrypt: "Deny" }`,
              activeLines: [2, 3],
              packet: "KMS Split Duties",
              telemetry: [
                tm("Root Store", "FIPS HSM", "ok"),
                tm("DBA Decrypt", "Denied", "ok"),
                tm("Crypto Shred", "Instant", "ok"),
              ],
              stages: [
                st("hsm", "HSM Root", "Hardware Lock", "done"),
                st("kek", "Tenant KEK", "Split Duties", "active", "No DBA Key"),
                st("dek", "Object DEK", "AES-256-GCM", "done"),
              ],
              inspect: [
                kv("dba_kms_access", "DENY", true),
                kv("gdpr_erase", "Crypto-Shred"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Destroying Master Keys Without Deletion Cooldown",
              explanation:
                "Deleting a Master KMS key instantly turns terabytes of encrypted customer backups into permanent unreadable noise! Enforce a 30-day pending deletion window, dual-person approval, and cross-region key replicas.",
              keyIdea: "Lock Master KMS keys with a 30-day deletion cooldown and test encrypted backup restores in DR regions.",
              whatChanged: [
                "Enabled 30-day pending deletion window + 2-person officer gate",
                "Replicated KMS key to DR region for backup restoration drills",
              ],
              notice: "Always verify that your DR region holds a replica of the KMS key before declaring DR ready!",
              code: `kms_key_policy:
  pending_deletion_days: 30
  multi_region: true
  delete_requires: "2-person security officer approval"`,
              activeLines: [2, 3, 4],
              packet: "Key Safety Lock",
              telemetry: [
                tm("Delete Delay", "30 Days", "ok"),
                tm("Multi-Region", "Replicated", "ok"),
                tm("Data Loss", "Prevented", "ok"),
              ],
              stages: [
                st("del", "Delete Call", "30d Cooldown", "error", "Alert Fired"),
                st("apr", "2-Person Gate", "SecOps Review", "active", "Protected"),
                st("ok", "Key Intact", "DR Tested OK", "done"),
              ],
              inspect: [
                kv("cooldown_days", "30", true),
                kv("approval", "Dual Control"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 2,
      title: "Identity, Access & Zero Trust",
      lessons: [
        makeCyberLesson(
          "cy-05-zero-trust-architecture",
          2,
          "Zero Trust Architecture (PEP & PDP)",
          "python",
          `def pdp_evaluate(req):
    if not req["mfa_verified"]:
        return "DENY: missing MFA"
    if req["device_posture"] != "managed_healthy":
        return "DENY: unmanaged device"
    if req["role"] == "sre" and req["resource"].startswith("prod/"):
        return "ALLOW (15m scoped session)"
    return "DENY: least privilege"

print(pdp_evaluate({"mfa_verified": True, "device_posture": "managed_healthy", "role": "sre", "resource": "prod/logs"}))
print(pdp_evaluate({"mfa_verified": True, "device_posture": "personal_laptop", "role": "sre", "resource": "prod/logs"}))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Castle-and-Moat Perimeter VPNs Fail Modern Breaches",
              explanation:
                "In legacy security, once an attacker phishes ONE corporate VPN login, they sit inside a trusted flat internal LAN and pivot straight to production databases unchallenged. Zero Trust assumes the network is already hostile: 'Never trust, always verify' every request.",
              caption: "User + Managed Device -> PEP (Identity Proxy) -> PDP (Policy Engine) -> Micro-Segmented App",
              keyIdea: "Zero Trust replaces implicit IP-network trust with continuous per-request identity + device verification.",
              whatChanged: [
                "Removed implicit allow rules tied to corporate VPN IP ranges",
                "Required user MFA + managed device health on every internal app",
              ],
              notice: "Zero Trust is an architecture (NIST SP 800-207), not a single checkbox vendor appliance.",
              zones: [
                { id: "pep", label: "Policy Enforcement", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "pdp", label: "Decision & Segment", fromIdx: 2, toIdx: 3, tone: "emerald" },
              ],
              noteCard: {
                title: "Zero Trust 3 Core Pillars",
                kind: "cheatsheet",
                rows: [
                  { label: "Verify Explicitly", value: "User + Device + Risk", badge: "Per Req" },
                  { label: "Least Privilege", value: "Scoped Short TTL", badge: "15m Grant" },
                  { label: "Assume Breach", value: "mTLS Micro-Segment", badge: "Contain" },
                ],
              },
              code: `# Legacy Castle-and-Moat (BROKEN): if src_ip in CORP_VPN: allow_all()
# Zero Trust (NIST 800-207):
decision = pdp.verify(user_mfa, device_posture, resource_scope, risk_score)`,
              activeLines: [3],
              packet: "Never Trust",
              telemetry: [
                tm("IP Trust", "Removed", "ok"),
                tm("Device Check", "Required", "ok"),
                tm("Standard", "NIST 800-207", "ok"),
              ],
              stages: [
                st("usr", "SRE + Device", "FIDO2 + Healthy", "done"),
                st("pep", "PEP Proxy", "Intercepts Req", "active", "Enforcer"),
                st("pdp", "PDP Engine", "Policy + Risk", "active", "Decision"),
                st("res", "Prod API", "15m Scoped", "done"),
              ],
              inspect: [
                kv("trust_by_ip", "Disabled", true),
                kv("framework", "NIST 800-207"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Micro-Segmentation Stops East-West Lateral Movement",
              explanation:
                "Even inside the same Kubernetes cluster or VPC, Zero Trust Network Policies + mTLS ensure a compromised marketing blog Pod can NEVER open a TCP socket to the payments ledger database!",
              keyIdea: "Default-deny East-West micro-segmentation shrinks breach blast radius down to a single service.",
              whatChanged: [
                "Applied default-deny NetworkPolicy across production namespaces",
                "Allowed ONLY attested `checkout-svc` -> `ledger-svc:8443` via mTLS",
              ],
              notice: "Roll out micro-segmentation in audit/log mode first to map real dependencies before enforcing deny.",
              code: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
spec:
  podSelector: { matchLabels: { app: ledger-svc } }
  ingress:
    - from: [{ podSelector: { matchLabels: { app: checkout-svc } } }]`,
              activeLines: [4, 6],
              packet: "Micro-Segment",
              telemetry: [
                tm("East-West", "Default Deny", "ok"),
                tm("Allowed Src", "checkout Only", "ok"),
                tm("Blast Radius", "1 Service", "ok"),
              ],
              stages: [
                st("blg", "Blog Pod", "Compromised", "error", "Blocked"),
                st("np", "NetPolicy", "Default Deny", "active", "mTLS + L4"),
                st("ldg", "Ledger Pod", "Untouched", "done"),
              ],
              inspect: [
                kv("east_west_mode", "Default Deny", true),
                kv("blast_radius", "1 Service"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Continuous Risk Re-Evaluation & Break-Glass Access",
              explanation:
                "Issuing an 8-hour session cookie without re-checking risk allows stolen session hijacking from an impossible travel IP. Terminate active sessions when device health drops—and maintain an offline audited Break-Glass path in case the IdP itself goes down!",
              keyIdea: "Combine continuous session risk evaluation with an audited offline Break-Glass emergency procedure.",
              whatChanged: [
                "Revoked active session within 30s when EDR flagged device tampering",
                "Stored Break-Glass admin credentials in hardware-MFA vault with P1 alert",
              ],
              notice: "Never route your IdP's own emergency recovery dependency through the same IdP!",
              code: `continuous_access:
  on_device_unhealthy: revoke_tokens_immediately
  on_impossible_travel: step_up_fido2_mfa
  break_glass_alert: "P1_SECURITY_PAGE"`,
              activeLines: [2, 3, 4],
              packet: "Continuous Eval",
              telemetry: [
                tm("Session Cut", "< 30 sec", "ok"),
                tm("Step-Up MFA", "FIDO2", "ok"),
                tm("Break-Glass", "Audited P1", "ok"),
              ],
              stages: [
                st("sig", "Risk Signal", "Device Unhealthy", "error", "Tampered"),
                st("rev", "Revoke Token", "Instant Cut", "active", "Continuous"),
                st("ok", "Break-Glass", "Vaulted Safe", "done"),
              ],
              inspect: [
                kv("continuous_eval", "Active", true),
                kv("break_glass", "Hardware Vault"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-06-enterprise-federation-saml-oidc",
          2,
          "Enterprise Federation (SAML, OIDC & SSO)",
          "yaml",
          `protocols = [
    {"name": "OIDC + OAuth 2.0", "format": "JSON / JWT", "best_for": "Web, Mobile, APIs (PKCE)"},
    {"name": "SAML 2.0", "format": "Signed XML", "best_for": "Legacy & Enterprise B2B SSO"},
]
for p in protocols:
    print(f"{p['name']:18s} | {p['format']:12s} | {p['best_for']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Single Sign-On (SSO) & Central Identity Provider (IdP)",
              explanation:
                "Giving employees 25 separate passwords across Git, Cloud, Sprint Board, and BI makes offboarding a nightmare. Enterprise SSO centralizes login at one Identity Provider (IdP) enforcing phishing-resistant FIDO2 MFA—and SCIM auto-deprovisions accounts the moment someone leaves.",
              caption: "User -> Central IdP (FIDO2 MFA) -> Signed OIDC JWT or SAML XML Assertion -> Enterprise Apps",
              keyIdea: "Central IdP SSO + SCIM provisioning lets one click disable access across every company tool in seconds.",
              whatChanged: [
                "Unified 25 tools behind central IdP with mandatory FIDO2 Passkey MFA",
                "SCIM offboarding revokes access across all apps in <60 seconds",
              ],
              notice: "SSO alone without SCIM leaves dormant user seats licensed and active inside SaaS apps after offboarding!",
              zones: [
                { id: "idp", label: "Central IdP + MFA", fromIdx: 0, toIdx: 1, tone: "indigo" },
                { id: "app", label: "Federated Apps", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "OIDC vs SAML 2.0 Comparison",
                kind: "cheatsheet",
                rows: [
                  { label: "OIDC / OAuth2", value: "JSON + JWT · PKCE", badge: "Modern Apps" },
                  { label: "SAML 2.0", value: "Signed XML Assertions", badge: "B2B Enterprise" },
                  { label: "SCIM 2.0", value: "Auto User/Group Sync", badge: "Offboarding" },
                ],
              },
              code: `# Central IdP Federation Flow
1. User -> App -> Redirect to IdP (with FIDO2 MFA)
2. IdP  -> Signed JWT (OIDC) or XML Assertion (SAML)
3. SCIM -> Auto-syncs role & offboarding state`,
              activeLines: [2, 3, 4],
              packet: "Central SSO",
              telemetry: [
                tm("MFA Type", "FIDO2 Passkey", "ok"),
                tm("Offboarding", "< 60s SCIM", "ok"),
                tm("Local PWs", "0", "ok"),
              ],
              stages: [
                st("usr", "Employee", "FIDO2 Touch", "done"),
                st("idp", "Central IdP", "Mints Token", "active", "SSO + SCIM"),
                st("app", "Cloud + SaaS", "Scoped Role", "done"),
              ],
              inspect: [
                kv("mfa_standard", "FIDO2 WebAuthn", true),
                kv("offboarding", "SCIM Auto"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. OIDC Authorization Code + PKCE vs SAML 2.0 XML",
              explanation:
                "Modern web and mobile apps use OIDC (built atop OAuth 2.0) with Authorization Code + PKCE (`code_verifier` hashed to `code_challenge`), keeping tokens off browser URLs. Enterprise B2B customers often require SAML 2.0 signed XML assertions.",
              keyIdea: "Always use OIDC Authorization Code + PKCE for new apps; support SAML 2.0 for enterprise B2B SSO.",
              whatChanged: [
                "Replaced deprecated OAuth Implicit Flow with Auth Code + PKCE",
                "Verified SAML XML signatures and `AudienceRestriction` per tenant",
              ],
              notice: "Never use the legacy OAuth Implicit Flow (`response_type=token`)—it leaks access tokens in browser history!",
              code: `# OIDC Auth Code + PKCE parameters
authorize_url = "/oauth2/authorize?response_type=code&code_challenge=" + s256(verifier) + "&state=" + csrf_state`,
              activeLines: [2],
              packet: "OIDC + PKCE",
              telemetry: [
                tm("Flow", "Auth Code+PKCE", "ok"),
                tm("Implicit Flow", "Banned", "ok"),
                tm("CSRF Guard", "state + nonce", "ok"),
              ],
              stages: [
                st("pkc", "PKCE Challenge", "SHA-256 Hash", "done"),
                st("cod", "Auth Code", "Backchannel Exch", "active", "No URL Leak"),
                st("jwt", "ID + Access JWT", "Verified", "done"),
              ],
              inspect: [
                kv("oidc_flow", "Code + PKCE", true),
                kv("saml_support", "B2B Ready"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Open Redirects, Missing `state` & XML Wrapping",
              explanation:
                "Accepting arbitrary `?redirect_uri=https://evil.com` lets attackers steal authorization codes! Similarly, omitting `state`/`nonce` invites Login CSRF, and naive SAML parsers fall to XML Signature Wrapping attacks.",
              keyIdea: "Strictly exact-match `redirect_uri`, verify `state` + `nonce`, and pin vetted SAML libraries.",
              whatChanged: [
                "Enforced exact allowlist matching on all OAuth `redirect_uri` values",
                "Validated `state` (CSRF), `nonce` (replay), `aud`, and `iss` claims",
              ],
              notice: "In multi-tenant B2B SAML, bind each customer's IdP certificate strictly to their own domain so Tenant A cannot sign logins for Tenant B!",
              code: `if redirect_uri not in REGISTERED_EXACT_REDIRECTS:
    raise HTTPException(400, "Unregistered redirect_uri")
verify_jwt(id_token, expected_aud=CLIENT_ID, expected_nonce=session.nonce)`,
              activeLines: [1, 3],
              packet: "Redirect + Aud Guard",
              telemetry: [
                tm("Open Redirect", "Blocked", "ok"),
                tm("Tenant Bind", "Strict Cert", "ok"),
                tm("JWT Claims", "iss+aud+nonce", "ok"),
              ],
              stages: [
                st("bad", "evil.com Redirect", "Wildcard Hit!", "error", "Blocked"),
                st("chk", "Exact Allowlist", "+ state/nonce", "active", "Verified"),
                st("ok", "Safe Login", "Zero Hijack", "done"),
              ],
              inspect: [
                kv("redirect_match", "Exact Only", true),
                kv("tenant_cert_pin", "Enforced"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-07-privileged-access-jit",
          2,
          "Privileged Access & Just-in-Time Elevation",
          "yaml",
          `def request_jit_elevation(engineer, ticket_id, reason):
    if not ticket_id.startswith("INC-") and not ticket_id.startswith("CHG-"):
        return "DENY: valid ticket required"
    return f"APPROVED_WITH_PEER: {engineer} -> prod-db-ro (TTL 30m, session recorded)"

print(request_jit_elevation("alice", "INC-402", "Investigate lock contention"))
print(request_jit_elevation("alice", "none", "Quick peek"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Zero Standing Privileges (ZSP) Eliminates Permanent Admins",
              explanation:
                "If 30 engineers hold permanent `Production Admin` access 24/7, phishing ANY ONE laptop compromises the entire company! Zero Standing Privileges gives engineers read-only or zero prod access by default, granting temporary elevation ONLY when needed.",
              keyIdea: "Zero Standing Privileges shrinks the window of admin exposure from 365 days to 30 minutes.",
              whatChanged: [
                "Revoked all permanent 24/7 `prod-admin` assignments",
                "Engineers carry standard least-privilege roles during normal coding",
              ],
              notice: "Start ZSP with human cloud admins and production database access—those hold the highest blast radius.",
              code: `standing_access:
  prod_admin_users: 0  # Zero permanent human admins!
  default_role:     read_only_observability`,
              activeLines: [2, 3],
              packet: "Zero Standing Priv",
              telemetry: [
                tm("Standing Admins", "0", "ok"),
                tm("Default Role", "Read-Only", "ok"),
                tm("Phish Risk", "Minimized", "ok"),
              ],
              stages: [
                st("day", "Normal Coding", "0 Prod Rights", "done"),
                st("zsp", "ZSP Policy", "No Permanent Adm", "active", "0 Admins"),
                st("obs", "Metrics/Logs", "Read-Only OK", "done"),
              ],
              inspect: [
                kv("standing_admins", "0", true),
                kv("default_prod", "Read-Only"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Just-in-Time (JIT) Elevation + Session Recording (PAM)",
              explanation:
                "During an outage, an engineer requests 30-minute `prod-db-admin` tied to incident ticket `INC-402`. A peer approves in chat, Privileged Access Management (PAM) issues a 30-min token, records every command/SQL query, and auto-revokes at T+30m.",
              keyIdea: "JIT requires justification + ticket + peer approval, then auto-expires and logs every privileged action.",
              whatChanged: [
                "JIT granted 30-min elevated session after peer chat approval",
                "PAM recorded full SSH/SQL session audit log before auto-revoking",
              ],
              notice: "Auto-approve low-risk read-only JIT during declared P1 pages while requiring peer sign-off for write/delete roles!",
              code: `jit_request:
  engineer: "alice"
  role:     "prod_ledger_ro"
  ticket:   "INC-402"
  ttl_min:  30
  approval: "peer_sre_required"`,
              activeLines: [3, 4, 5, 6],
              packet: "30m JIT Grant",
              telemetry: [
                tm("Grant TTL", "30 min Auto-Cut", "ok"),
                tm("Peer Approval", "Verified", "ok"),
                tm("Session Audit", "100% Recorded", "ok"),
              ],
              stages: [
                st("req", "Request JIT", "INC-402 + Reason", "done"),
                st("apr", "Peer Approve", "1-Click Chat", "active", "30m Grant"),
                st("pam", "PAM Bastion", "Recorded & Cut", "done"),
              ],
              inspect: [
                kv("jit_ttl_min", "30", true),
                kv("session_recorded", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Self-Approval Loopholes & Direct SSH Bastions",
              explanation:
                "Letting engineers approve their own JIT requests—or leaving port 22 SSH keys lying on laptops—defeats PAM completely! Enforce dual-control (`approver != requester`) and replace static SSH keys with short-lived certificate-based session tunnels.",
              keyIdea: "Block self-approval (`approver != requester`) and eliminate static SSH keys in favor of PAM session tunnels.",
              whatChanged: [
                "Enforced `approver != requester` policy on all JIT workflows",
                "Closed TCP port 22 globally; replaced with audited identity-aware tunnels",
              ],
              notice: "Keep 2 offline Break-Glass hardware tokens in a physical safe with instant P1 alerts if ever used.",
              code: `# PAM Enforcement Guardrails:
# 1. approver != requester (self-approval blocked!)
# 2. Port 22 closed -> audited identity-aware session proxy only`,
              activeLines: [2, 3],
              packet: "No Self-Approve",
              telemetry: [
                tm("Self-Approve", "Blocked", "ok"),
                tm("Port 22 SSH", "Closed", "ok"),
                tm("Static Keys", "0", "ok"),
              ],
              stages: [
                st("bad", "Self-Approve", "Insider Risk!", "error", "Blocked"),
                st("pam", "Dual Control", "Peer != Req", "active", "Enforced"),
                st("ok", "Audited Proxy", "Zero SSH Keys", "done"),
              ],
              inspect: [
                kv("self_approval", "Blocked", true),
                kv("port_22", "Closed"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-08-non-human-workload-identity",
          2,
          "Non-Human Workload Identity",
          "yaml",
          `identities = {"human_employees": 120, "service_bots_tokens": 1450}
ratio = identities["service_bots_tokens"] / identities["human_employees"]
print(f"Non-human identities outnumber humans by {ratio:.1f}x!")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Non-Human Identities (NHIs) Outnumber Humans 10:1",
              explanation:
                "Every microservice, CI runner, Kubernetes Pod, cron job, and AI agent uses a Non-Human Identity (NHI) to read databases and call APIs. Because NHIs rarely trigger MFA prompts, leaked static API keys are the #1 entry point for cloud breaches!",
              keyIdea: "Treat service accounts, CI tokens, and AI agents as first-class identities with strict lifecycle controls.",
              whatChanged: [
                "Inventoried 1,450 service tokens, bots, and OAuth apps across org",
                "Assigned explicit human owner + expiry to every non-human identity",
              ],
              notice: "Every NHI must have a named owning team—orphan tokens with no owner are prime attacker targets!",
              code: `nhi_inventory_policy:
  owner_team_required: true
  mfa_bypass_risk:     "Mitigate via short-lived OIDC + IP/workload attestation"`,
              activeLines: [2, 3],
              packet: "NHI Governance",
              telemetry: [
                tm("NHI Ratio", "12:1 Humans", "warn"),
                tm("Owner Tagged", "100%", "ok"),
                tm("Orphan Bots", "0", "ok"),
              ],
              stages: [
                st("inv", "NHI Discovery", "1,450 Bots/Keys", "done"),
                st("own", "Assign Owner", "Team + Purpose", "active", "Accountable"),
                st("exp", "Auto-Expiry", "Prune Unused", "done"),
              ],
              inspect: [
                kv("nhi_count", "1,450", true),
                kv("owner_required", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Cryptographic Workload Attestation (SPIFFE / OIDC)",
              explanation:
                "Instead of storing static secrets in CI or Kubernetes, the orchestrator attests the running workload ('this is genuinely Pod `orders-api` in namespace `prod`') and issues a short-lived SPIFFE SVID cert or OIDC JWT valid for 15–60 minutes.",
              keyIdea: "Replace long-lived static API keys with short-lived cryptographic workload identities (SPIFFE / OIDC).",
              whatChanged: [
                "Migrated CI pipelines and K8s Pods from static keys to OIDC/SPIFFE",
                "Short-lived tokens expire automatically in 15 minutes",
              ],
              notice: "Short-lived workload tokens require zero manual rotation—they refresh continuously in memory!",
              code: `# Workload Identity via SPIFFE / OIDC (0 static secrets!)
workload_spiffe_id: "spiffe://prod.cluster/ns/payments/sa/orders-api"
token_ttl_minutes: 15`,
              activeLines: [2, 3],
              packet: "SPIFFE / OIDC",
              telemetry: [
                tm("Static Keys", "0", "ok"),
                tm("Token TTL", "15 min", "ok"),
                tm("Auto-Rotate", "Continuous", "ok"),
              ],
              stages: [
                st("k8s", "orders-api Pod", "Attested Node", "done"),
                st("spf", "SPIFFE / STS", "Mints 15m SVID", "active", "Zero Keys"),
                st("db", "Target Vault/DB", "Verifies Claim", "done"),
              ],
              inspect: [
                kv("spiffe_id", "ns/payments/orders-api", true),
                kv("ttl_min", "15"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Dormant Tokens, Shared Bots & Over-Privileged AI Agents",
              explanation:
                "Old CI tokens left unused for 9 months, shared `deploy-bot` accounts, and AI agents handed full `Admin` tokens create massive silent risk. Auto-disable NHIs after 60 days of inactivity and scope AI agent tools strictly to minimal actions!",
              keyIdea: "Auto-revoke dormant NHIs (>60d idle) and enforce narrow per-tool scopes on AI agents.",
              whatChanged: [
                "Automated sweeper disabled 112 service tokens idle > 60 days",
                "Scoped AI support agent to read-only KB + draft-ticket (never delete/refund)",
              ],
              notice: "Never share one service account across multiple unrelated apps—give each microservice its own identity!",
              code: `nhi_hygiene:
  disable_after_idle_days: 60
  one_identity_per_service: true
  ai_agent_max_scope: "read_kb_and_create_draft_only"`,
              activeLines: [2, 3, 4],
              packet: "60d NHI Sweep",
              telemetry: [
                tm("Idle Cutoff", "60 Days", "ok"),
                tm("Shared Bots", "0", "ok"),
                tm("AI Agent Scope", "Minimal", "ok"),
              ],
              stages: [
                st("bad", "Idle 9m Key", "Silent Backdoor", "error", "112 Found"),
                st("swp", "60d Sweeper", "Auto-Disabled", "active", "Cleaned"),
                st("ok", "1 Bot / App", "Scoped Safe", "done"),
              ],
              inspect: [
                kv("idle_cutoff", "60 days", true),
                kv("ai_agent_scope", "Minimal Read/Draft"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 3,
      title: "Network Defense & Perimeter",
      lessons: [
        makeCyberLesson(
          "cy-09-firewalls-waf-reverse-proxies",
          3,
          "Firewalls, WAFs & Reverse Proxies",
          "yaml",
          `rules = ["UNION SELECT", "<script>", "../etc/passwd"]
def waf_inspect(req_path, rps):
    if rps > 200:
        return "429 RATE_LIMITED (L7 Flood)"
    if any(sig.lower() in req_path.lower() for sig in rules):
        return "403 WAF_BLOCKED (OWASP Signature)"
    return "200 ALLOWED"

print("Normal:", waf_inspect("/api/products?cat=books", 12))
print("SQLi:", waf_inspect("/api/products?id=1 UNION SELECT *", 5))`,
          [
            {
              tag: "CONCEPT",
              title: "1. L3/L4 Firewalls vs Reverse Proxies vs L7 WAFs",
              explanation:
                "A Network Firewall (L3/L4) blocks unwanted IPs and ports (allow 443, drop 22/5432). A Reverse Proxy terminates TLS and hides internal topology. A Web Application Firewall (L7 WAF) inspects decrypted HTTP headers, URLs, and bodies to block SQLi, XSS, and bots.",
              caption: "Internet -> L4 Firewall (Ports) -> Reverse Proxy + L7 WAF (HTTP Payload) -> Private App",
              keyIdea: "L4 Firewalls guard ports & IPs; Reverse Proxies terminate TLS; L7 WAFs inspect HTTP payloads.",
              whatChanged: [
                "L4 firewall locked public ingress strictly to TCP 443",
                "L7 WAF blocked SQL injection probe before reaching backend API",
              ],
              notice: "A WAF is defense-in-depth—NEVER skip parameterized SQL queries or output encoding in app code!",
              zones: [
                { id: "l4", label: "L4 Port Gate", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "l7", label: "L7 Proxy + WAF", fromIdx: 2, toIdx: 3, tone: "emerald" },
              ],
              noteCard: {
                title: "Perimeter Defense Layers",
                kind: "cheatsheet",
                rows: [
                  { label: "L3/L4 Firewall", value: "IP + Port Filter", badge: "Drop 22/5432" },
                  { label: "Reverse Proxy", value: "TLS Term + Routing", badge: "Hide Origin" },
                  { label: "L7 WAF", value: "Inspect HTTP Body", badge: "OWASP CRS" },
                ],
              },
              code: `perimeter_stack:
  l4_firewall:   "ALLOW TCP 443 ONLY (DROP 22, 3306, 5432)"
  reverse_proxy: "TLS 1.3 + Strip internal headers"
  l7_waf:        "Block OWASP Core Rule Set (SQLi, XSS, Traversal)"`,
              activeLines: [2, 3, 4],
              packet: "L4 + L7 Shield",
              telemetry: [
                tm("L4 Ports", "443 Only", "ok"),
                tm("L7 SQLi/XSS", "Blocked", "ok"),
                tm("Origin Hits", "0 Bad Req", "ok"),
              ],
              stages: [
                st("atk", "SQLi Probe", "Port 443 HTTP", "error", "Malicious"),
                st("l4", "L4 Firewall", "Port 443 OK", "done"),
                st("waf", "L7 WAF Edge", "403 Blocked!", "active", "OWASP CRS"),
                st("api", "Private API", "Protected", "done"),
              ],
              inspect: [
                kv("l4_scope", "IP + Port", true),
                kv("l7_scope", "HTTP Payload", true),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Adaptive L7 Rate Limiting & Origin IP Concealment",
              explanation:
                "Reverse proxies protect `/api/login` and `/api/search` from credential-stuffing bots with adaptive rate limits (HTTP 429). Crucially, hide your origin server's real IP behind the proxy and allowlist ONLY proxy IPs at the origin firewall.",
              keyIdea: "Rate-limit expensive endpoints at the reverse proxy and block direct-to-origin IP bypasses.",
              whatChanged: [
                "Capped `/api/login` at 10 req/min per IP + TLS fingerprint",
                "Origin Security Group accepts traffic strictly from Reverse Proxy IPs",
              ],
              notice: "Return `Retry-After` headers on 429s so well-behaved API integrations back off cleanly.",
              code: `rate_limits:
  - { path: "/api/login",  limit: "10/min per IP", action: "429" }
  - { path: "/api/search", limit: "60/min per IP", action: "429" }`,
              activeLines: [2, 3],
              packet: "L7 Rate Limit",
              telemetry: [
                tm("Bots Blocked", "98.7%", "ok"),
                tm("Origin IP", "Hidden", "ok"),
                tm("Real Users", "200 OK", "ok"),
              ],
              stages: [
                st("bot", "Bot Flood", "950 req/sec", "error", "Cred Stuff"),
                st("rl", "Proxy Limit", "10/m -> 429", "active", "Throttled"),
                st("usr", "Real Users", "Smooth 200", "done"),
              ],
              inspect: [
                kv("login_limit", "10 req/min", true),
                kv("origin_exposed", "False"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: WAF False Positives & Leaked Origin DNS",
              explanation:
                "Turning a brand-new WAF rule straight to `BLOCK` can lock out legitimate users typing text like `'select a date from...'`! Always deploy new WAF rules in `COUNT / LOG` mode for 48 hours first, and scrub old DNS records that leak your origin IP.",
              keyIdea: "Roll out WAF rules in Count mode first, tune exceptions, then enforce Block mode.",
              whatChanged: [
                "Ran new OWASP rule in Count mode for 48h and fixed 2 false positives",
                "Removed legacy `direct.` DNS A-record pointing to origin IP",
              ],
              notice: "Attackers search historical DNS logs (like `mail.` or `dev.`) to find origin IPs and bypass WAFs!",
              code: `# Safe WAF Rollout: COUNT (48h dry-run) -> Tune -> BLOCK
rule_mode: COUNT`,
              activeLines: [2],
              packet: "Count-First WAF",
              telemetry: [
                tm("False Blocks", "0%", "ok"),
                tm("Rollout", "Count -> Block", "ok"),
                tm("DNS Leaks", "0", "ok"),
              ],
              stages: [
                st("cnt", "Count Mode", "48h Dry-Run", "done"),
                st("tun", "Tune Rules", "Fix 2 False+", "active", "Verified"),
                st("blk", "Block Mode", "Safe Enforce", "done"),
              ],
              inspect: [
                kv("phase_1", "COUNT (48h)", true),
                kv("false_positives", "0"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-10-ids-ips-network-detection",
          3,
          "IDS, IPS & Network Detection",
          "yaml",
          `traffic = [
    {"src": "10.0.1.5", "dst": "10.0.2.9:5432", "bytes": 4200, "beacon_sec": None},
    {"src": "10.0.1.8", "dst": "198.51.100.77:443", "bytes": 64, "beacon_sec": 60},
]
for t in traffic:
    alert = "C2_BEACON_ALERT" if t["beacon_sec"] == 60 else "NORMAL"
    print(f"{t['src']} -> {t['dst']} => {alert}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Passive IDS (Out-of-Band) vs Inline IPS (Active Blocker)",
              explanation:
                "An Intrusion Detection System (IDS) reads a mirrored copy (TAP) of network traffic and alerts the SOC with zero added latency. An Intrusion Prevention System (IPS) sits inline in the traffic path and actively drops exploit packets.",
              caption: "Passive IDS (Zero Latency Mirror) vs Inline IPS (Active Drop) + Encrypted NDR",
              keyIdea: "IDS observes out-of-band without slowing packets; IPS sits inline to block active exploits.",
              whatChanged: [
                "Mirrored VPC flow traffic to passive IDS for lateral scan detection",
                "Inline IPS dropped known Log4Shell exploit strings at gateway",
              ],
              notice: "Always configure inline IPS fail-open vs fail-closed behavior intentionally to match your availability SLA.",
              zones: [
                { id: "ids", label: "Out-of-Band IDS", fromIdx: 0, toIdx: 1, tone: "sky" },
                { id: "ips", label: "Inline IPS", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "IDS vs IPS vs NDR",
                kind: "cheatsheet",
                rows: [
                  { label: "Passive IDS", value: "Traffic Mirror · Alert", badge: "0ms Latency" },
                  { label: "Inline IPS", value: "In-Path · Drop Bad", badge: "Blocks" },
                  { label: "Encrypted NDR", value: "DNS + Flow + JA4", badge: "No TLS Break" },
                ],
              },
              code: `# IDS vs IPS placement
IDS: Traffic Mirror (TAP) -> Inspect -> Alert SIEM (Zero Latency)
IPS: Inline Gateway       -> Inspect -> Drop Bad / Forward Good`,
              activeLines: [2, 3],
              packet: "IDS vs IPS",
              telemetry: [
                tm("IDS Mode", "Out-of-Band", "ok"),
                tm("IPS Mode", "Inline Drop", "ok"),
                tm("Latency", "< 1 ms", "ok"),
              ],
              stages: [
                st("pkt", "Net Traffic", "VPC Flows", "done"),
                st("ids", "Passive IDS", "Mirrors & Logs", "active", "Alert Only"),
                st("ips", "Inline IPS", "Drops Exploit", "active", "Active Block"),
              ],
              inspect: [
                kv("ids_action", "Detect & Alert", true),
                kv("ips_action", "Detect & Drop", true),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Encrypted Threat Detection via DNS, JA4 & Beaconing",
              explanation:
                "Over 95% of traffic is TLS-encrypted, so how does Network Detection & Response (NDR) catch malware without breaking HTTPS? By analyzing DNS queries (brand-new DGA domains), TLS JA4 fingerprints, and exact periodic C2 beaconing (e.g., 60s heartbeat).",
              keyIdea: "Even without decrypting TLS, DNS logs + flow timing + JA4 fingerprints expose command-and-control.",
              whatChanged: [
                "NDR flagged exact 60-second periodic outbound beacon from `10.0.1.8`",
                "Blocked DNS resolution to 2-day-old malicious domain via protective DNS",
              ],
              notice: "Internal DNS query logs are one of the highest-signal, lowest-cost datasets in security monitoring.",
              code: `ndr_signals:
  - dns_domain_age_days < 7
  - periodic_beacon_jitter < 2%  # Exact 60s heartbeat!
  - ja4_tls_fingerprint in known_malware_db`,
              activeLines: [2, 3, 4],
              packet: "Beacon Detect",
              telemetry: [
                tm("TLS Break", "Not Needed", "ok"),
                tm("C2 Beacon", "60s Caught!", "warn"),
                tm("DNS Guard", "Protective", "ok"),
              ],
              stages: [
                st("tls", "HTTPS Flow", "Encrypted Blob", "done"),
                st("meta", "Flow + DNS", "60s Beacon + JA4", "active", "Metadata"),
                st("al", "C2 Detected", "Host Isolated", "done"),
              ],
              inspect: [
                kv("beacon_sec", "60s periodic", true),
                kv("tls_decrypted", "No"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: East-West Blind Spots & Unfiltered DB Egress",
              explanation:
                "Monitoring only North-South internet perimeter traffic leaves attackers invisible once inside your VPC—and open `0.0.0.0/0` outbound internet from DB subnets lets stolen dumps walk right out!",
              keyIdea: "Enable VPC Flow Logs internally and block direct outbound internet from database subnets.",
              whatChanged: [
                "Enabled East-West VPC Flow Logs and internal DNS logging",
                "Blocked all direct internet egress from database subnets",
              ],
              notice: "Restricting outbound egress stops 90% of reverse shells and automated ransomware callbacks cold.",
              code: `egress_policy:
  db_subnet:  DENY_ALL_INTERNET
  app_subnet: ALLOW_LIST [trusted_payment_api, cloud_kms]`,
              activeLines: [2, 3],
              packet: "Egress Lock",
              telemetry: [
                tm("Flow Logs", "100% VPC", "ok"),
                tm("DB Egress", "Blocked", "ok"),
                tm("Rev Shell", "Neutralized", "ok"),
              ],
              stages: [
                st("bad", "Open Egress", "Easy Exfil!", "error", "Blind Spot"),
                st("flw", "VPC Flows", "East-West Vis", "active", "Logged"),
                st("ok", "Egress Deny", "Allowlist Only", "done"),
              ],
              inspect: [
                kv("vpc_flow_logs", "Enabled", true),
                kv("db_egress", "DENY ALL"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-11-ddos-anycast-scrubbing",
          3,
          "DDoS Mitigation & Anycast Scrubbing",
          "yaml",
          `pops = 300
attack_gbps = 450
per_pop_gbps = attack_gbps / pops
print(f"{attack_gbps} Gbps distributed across {pops} Anycast PoPs = {per_pop_gbps:.1f} Gbps/PoP (easily absorbed!)")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Volumetric L3/L4 Floods vs Protocol & L7 App Floods",
              explanation:
                "DDoS attacks hit at three layers: Volumetric (450 Gbps UDP/DNS amplification saturating pipes), Protocol (SYN floods exhausting server connection tables), and Application L7 (low-bandwidth HTTPS floods hammering expensive `/search` or `/login` DB queries).",
              keyIdea: "Defend L3/L4 floods with global Anycast capacity and L7 floods with adaptive edge rate limits + caching.",
              whatChanged: [
                "Mapped DDoS defenses across L3/L4 Volumetric, SYN State, and L7 HTTP",
                "Absorbed 450 Gbps UDP reflection flood without saturating origin",
              ],
              notice: "No single datacenter link can out-scale a 500 Gbps botnet—always absorb volumetric attacks at a global Anycast edge!",
              code: `ddos_layers:
  l3_volumetric: "Anycast BGP across 300+ global edge PoPs"
  l4_protocol:   "Stateless SYN cookies drop spoofed half-open handshakes"
  l7_app_flood:  "Edge cache + adaptive JA4/IP rate limits"`,
              activeLines: [2, 3, 4],
              packet: "3-Layer Shield",
              telemetry: [
                tm("Attack Peak", "450 Gbps", "warn"),
                tm("Per-PoP Load", "1.5 Gbps", "ok"),
                tm("Origin CPU", "18% Calm", "ok"),
              ],
              stages: [
                st("bot", "Botnet 450G", "UDP + SYN + L7", "error", "DDoS"),
                st("any", "300 Edge PoPs", "1.5G / PoP", "active", "Anycast"),
                st("org", "Origin App", "100% Online", "done"),
              ],
              inspect: [
                kv("anycast_pops", "300+", true),
                kv("syn_cookies", "Enabled"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Anycast BGP Scrubbing & Stateless SYN Cookies",
              explanation:
                "With BGP Anycast, 300+ global scrubbing centers advertise the exact same public IP. Each attacker packet naturally routes to the nearest PoP, where stateless SYN cookies validate real TCP clients before forwarding clean traffic over private tunnels to your origin.",
              keyIdea: "Anycast spreads traffic geographically while SYN cookies protect stateful connection tables.",
              whatChanged: [
                "Anycast BGP divided global botnet traffic across 300 scrubbing nodes",
                "SYN cookies dropped 100% of spoofed-IP SYN flood packets at line rate",
              ],
              notice: "Cache public landing pages and `/api/catalog` responses at the edge so L7 floods bounce off CDN RAM!",
              code: `# Stateless SYN cookie verification at edge scrubber
edge_scrubber:
  bgp_anycast: enabled
  syn_cookies: always_on_under_pressure
  clean_tunnel: gre_or_private_backbone -> origin`,
              activeLines: [2, 3, 4],
              packet: "Anycast Scrub",
              telemetry: [
                tm("Dropped Edge", "99.9%", "ok"),
                tm("Spoofed SYNs", "0 to Origin", "ok"),
                tm("Clean Tunnel", "Backbone", "ok"),
              ],
              stages: [
                st("bgp", "BGP Anycast", "Nearest PoP", "done"),
                st("syn", "SYN Cookies", "Drop Spoofed", "active", "Line Rate"),
                st("cln", "Clean Pipe", "To Origin", "done"),
              ],
              inspect: [
                kv("mitigation", "Anycast + SYN Cookie", true),
                kv("dropped_pct", "99.9%"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Autoscaling Into a DDoS Bill & Unprotected Subdomains",
              explanation:
                "If an L7 botnet hits an uncached search API without edge rate limits, your cloud autoscaler will happily spin up 200 pods and hand you a $30,000 invoice! Always rate-limit at the edge BEFORE traffic triggers autoscaling.",
              keyIdea: "Enforce edge rate limits and `maxReplicas` caps so DDoS traffic never triggers runaway cloud bills.",
              whatChanged: [
                "Added edge JS/bot challenge + 429 rate limits before origin LB",
                "Put `api.`, `www.`, and `auth.` behind the same Anycast WAF/CDN shield",
              ],
              notice: "Never leave an origin IP exposed on a forgotten subdomain like `staging.` or `direct.`!",
              code: `# Block L7 bots at the edge BEFORE autoscalers spin up costly pods!
edge_rate_limit: "30 req / 10s per IP on uncached search"
k8s_hpa_cap:     "maxReplicas: 20"`,
              activeLines: [2, 3],
              packet: "Edge Bill Guard",
              telemetry: [
                tm("Bot 429s", "Blocked Edge", "ok"),
                tm("Pod Scale", "Capped Safe", "ok"),
                tm("Bill Spike", "$0 Waste", "ok"),
              ],
              stages: [
                st("bad", "Uncapped Scale", "200 Pods = $$$", "error", "Bill Attack"),
                st("edg", "Edge 429 Gate", "Drops Flood", "active", "Protected"),
                st("ok", "Origin Calm", "Real Users OK", "done"),
              ],
              inspect: [
                kv("edge_throttle", "Active", true),
                kv("max_replicas", "20"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-12-dnssec-email-auth",
          3,
          "DNSSEC & Email Auth (SPF, DKIM & DMARC)",
          "yaml",
          `def dmarc_check(spf_pass, dkim_pass, aligned):
    if (spf_pass or dkim_pass) and aligned:
        return "DMARC_PASS (Deliver to Inbox)"
    return "DMARC_REJECT (Block Spoofed Phish!)"

print("Legit mailer:", dmarc_check(True, True, True))
print("Spoofed phish:", dmarc_check(False, False, False))`,
          [
            {
              tag: "CONCEPT",
              title: "1. DNSSEC Prevents DNS Cache Poisoning & Spoofed Lookups",
              explanation:
                "Classic DNS answers are unauthenticated UDP packets—anyone on a rogue network can spoof `api.example.com -> 198.51.100.99`! DNSSEC signs DNS records (`RRSIG`) chaining up to the root DNS zone (`DS` record) so resolvers reject forged DNS answers.",
              keyIdea: "DNSSEC cryptographically signs DNS records to stop cache poisoning and rogue redirects.",
              whatChanged: [
                "Published signed `DNSKEY` and `RRSIG` records for company zone",
                "Registered `DS` hash at domain registrar linking to TLD parent",
              ],
              notice: "DNSSEC proves DNS integrity—you STILL need HTTPS/TLS to encrypt the actual HTTP payload!",
              code: `# DNSSEC Chain of Trust: Root -> .com TLD (DS) -> Domain (DNSKEY -> RRSIG)
example.com.  IN RRSIG A 13 2 300 ... (ECDSA P-256 signature)`,
              activeLines: [2],
              packet: "DNSSEC Signed",
              telemetry: [
                tm("DNS Integrity", "ECDSA Signed", "ok"),
                tm("Cache Poison", "Blocked", "ok"),
                tm("Registrar DS", "Linked", "ok"),
              ],
              stages: [
                st("tld", ".com TLD", "DS Hash Record", "done"),
                st("dns", "Authoritative", "Signed RRSIG", "active", "DNSSEC"),
                st("res", "Resolver", "Verified IP", "done"),
              ],
              inspect: [
                kv("dnssec", "Enabled (Alg 13)", true),
                kv("cache_poisoning", "Mitigated"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. SPF, DKIM & DMARC Stop Attackers Spoofing Your Domain",
              explanation:
                "By default, anyone can send an email claiming `From: ceo@yourcompany.com`! SPF lists authorized sending IPs, DKIM cryptographically signs the email headers + body, and DMARC ties them together with domain alignment and `p=reject`.",
              keyIdea: "SPF (authorized IPs) + DKIM (signed message) + DMARC (`p=reject` alignment) stop brand spoofing.",
              whatChanged: [
                "Published SPF TXT record listing only approved transactional mailers",
                "Enabled 2048-bit DKIM signing + enforced DMARC `p=reject`",
              ],
              notice: "Forwarding breaks SPF alone because the forwarder's IP differs—that's why DKIM + DMARC are essential!",
              code: `# DNS TXT Records for Email Authentication:
# SPF:   "v=spf1 include:_spf.mail-provider.example -all"
# DKIM:  "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A..."
# DMARC: "v=DMARC1; p=reject; rua=mailto:dmarc-reports@example.com"`,
              activeLines: [2, 3, 4],
              packet: "SPF+DKIM+DMARC",
              telemetry: [
                tm("SPF Policy", "Hardfail -all", "ok"),
                tm("DKIM Key", "2048-bit", "ok"),
                tm("DMARC", "p=reject", "ok"),
              ],
              stages: [
                st("spf", "SPF Check", "Sender IP OK", "done"),
                st("dkm", "DKIM Verify", "2048b Sig OK", "done"),
                st("dmc", "DMARC Policy", "p=reject Align", "active", "Spoof Blocked"),
              ],
              inspect: [
                kv("dmarc_policy", "p=reject", true),
                kv("dkim_bits", "2048"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Jumping Straight to `p=reject` & Broken SPF Lookups",
              explanation:
                "Publishing DMARC `p=reject` on Day 1 silently blocks your own HR or billing SaaS emails if they weren't added to SPF/DKIM yet! Also, SPF fails completely (`PermError`) if your `include:` chain exceeds 10 DNS lookups!",
              keyIdea: "Ramp DMARC `p=none` -> `p=quarantine` -> `p=reject` using `rua` reports, and stay under 10 SPF DNS lookups.",
              whatChanged: [
                "Collected `p=none` DMARC `rua` XML reports for 3 weeks to onboard Marketing SaaS",
                "Flattened SPF includes from 12 lookups down to 5 before enforcing `p=reject`",
              ],
              notice: "Never use `+all` or `?all` in SPF—always end with `-all` (hardfail) once senders are verified.",
              code: `# Safe DMARC Rollout:
# Week 1-3: v=DMARC1; p=none; rua=mailto:dmarc@example.com
# Week 4-5: v=DMARC1; p=quarantine; pct=100
# Week 6+:  v=DMARC1; p=reject; rua=mailto:dmarc@example.com`,
              activeLines: [2, 3, 4],
              packet: "Safe DMARC Ramp",
              telemetry: [
                tm("SPF Lookups", "5 / 10 Max", "ok"),
                tm("Legit Mail", "100% Inbox", "ok"),
                tm("Spoof Mail", "100% Blocked", "ok"),
              ],
              stages: [
                st("non", "p=none Monitor", "Read rua XML", "done"),
                st("qur", "p=quarantine", "Verify SaaS", "active", "5 Lookups"),
                st("rej", "p=reject Live", "Zero Spoofs", "done"),
              ],
              inspect: [
                kv("spf_lookups", "5 / 10", true),
                kv("rollout", "none -> quarantine -> reject"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 4,
      title: "SOC & Incident Response",
      lessons: [
        makeCyberLesson(
          "cy-13-soc-siem-soar-xdr",
          4,
          "SOC Architecture (SIEM, SOAR & XDR)",
          "yaml",
          `events = [
    {"src": "IdP", "user": "dev1", "event": "8x_failed_mfa_push"},
    {"src": "CloudAudit", "user": "dev1", "event": "new_iam_key_created"},
]
if len({e["src"] for e in events}) >= 2:
    print("SIEM CORRELATION P1 -> SOAR Playbook: Revoke key + Isolate laptop + Page SOC")`,
          [
            {
              tag: "CONCEPT",
              title: "1. How SIEM, SOAR & XDR Work Together in a Modern SOC",
              explanation:
                "XDR correlates deep native telemetry across endpoints, email, and identity. SIEM aggregates & correlates logs from EVERY cloud, firewall, IdP, and app source. SOAR executes automated containment playbooks in seconds.",
              caption: "XDR + Cloud/IdP Telemetry -> SIEM Correlation Engine -> SOAR Automated Containment",
              keyIdea: "XDR = unified endpoint/email/cloud sensors; SIEM = central log correlation brain; SOAR = automated hands.",
              whatChanged: [
                "Streamed IdP, Cloud Audit, Firewall, and XDR signals into central SIEM",
                "Correlated multi-source attack chain into 1 high-confidence P1 alert",
              ],
              notice: "Single-signal alerts drown analysts; correlating 2+ signals across IdP + Cloud + Endpoint produces crisp P1s.",
              zones: [
                { id: "col", label: "Telemetry Sensors", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "sim", label: "SIEM Brain", fromIdx: 1, toIdx: 1, tone: "indigo" },
                { id: "sor", label: "SOAR Auto-Act", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Modern SOC Architecture Stack",
                kind: "cheatsheet",
                rows: [
                  { label: "XDR", value: "Cross-Layer Sensors", badge: "Endpoint+Mail" },
                  { label: "SIEM", value: "Log Store + Correlate", badge: "Multi-Source" },
                  { label: "SOAR", value: "Automated Playbooks", badge: "12s Contain" },
                ],
              },
              code: `# SOC Detection & Response Flow:
XDR (Host + Email + Identity) + Cloud Audit -> SIEM Correlator -> SOAR`,
              activeLines: [2],
              packet: "SOC Stack Flow",
              telemetry: [
                tm("XDR", "Cross-Layer", "ok"),
                tm("SIEM", "Correlator", "ok"),
                tm("SOAR", "Auto-Contain", "ok"),
              ],
              stages: [
                st("xdr", "XDR + Logs", "Host & Cloud", "done"),
                st("sim", "SIEM Engine", "Correlate P1", "active", "Multi-Signal"),
                st("sor", "SOAR Bot", "Contain 12s", "done"),
              ],
              inspect: [
                kv("siem_role", "Log Correlation", true),
                kv("soar_role", "Auto Containment", true),
              ],
            },
            {
              tag: "FLOW",
              title: "2. SOAR Playbooks Contain Threats in 12 Seconds at 3 AM",
              explanation:
                "When SIEM correlates 8 failed MFA prompts followed by a new access key creation, SOAR automatically disables the new key, revokes IdP sessions, enriches the source IP threat score, and opens a war room channel in 12 seconds.",
              keyIdea: "Automate reversible containment actions via SOAR; keep destructive actions human-approved.",
              whatChanged: [
                "SOAR disabled leaked key and killed active IdP sessions in 12s",
                "On-call analyst received a pre-enriched incident summary",
              ],
              notice: "Put strict guardrails in SOAR so playbooks can never disable Break-Glass accounts or core prod DBs!",
              code: `soar_playbook: compromised_identity
steps:
  1. iam.disable_access_key(key_id)     # Reversible containment
  2. idp.revoke_user_sessions(user_id)
  3. chat.open_p1_incident(evidence=enriched)`,
              activeLines: [3, 4, 5],
              packet: "SOAR 12s Act",
              telemetry: [
                tm("MTTC", "12 sec", "ok"),
                tm("Key Status", "Disabled", "ok"),
                tm("Reversible", "Yes (Safe)", "ok"),
              ],
              stages: [
                st("al", "P1 SIEM Hit", "Leaked Key", "error", "T+0s"),
                st("pb", "SOAR Engine", "Disable & Cut", "active", "T+12s"),
                st("an", "SOC Analyst", "Review Clean", "done"),
              ],
              inspect: [
                kv("mttc_sec", "12", true),
                kv("sessions_cut", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: SIEM Alert Fatigue & Broken Log Pipelines",
              explanation:
                "Drowning analysts in 1,500 noisy alerts per day guarantees the ONE real ransomware alert gets missed—and a silent syslog parser break leaves the SOC blind for weeks! Manage rules as Detection-as-Code with CI unit tests.",
              keyIdea: "Test Sigma/SIEM detection rules in CI and prune noisy low-fidelity alerts weekly.",
              whatChanged: [
                "Pruned 40 noisy rules; daily alert queue fell from 400 to 14 crisp P1s",
                "Added pipeline health canary verifying log ingestion lag < 60s",
              ],
              notice: "Track True-Positive rate per detection rule—archive or rewrite any rule under 50% TP!",
              code: `# Detection-as-Code CI check
sigma_rules/iam_key_abuse.yml -> unit_test: PASS
true_positive_rate_30d: 89% (Healthy > 70%)`,
              activeLines: [2, 3],
              packet: "Sigma CI Test",
              telemetry: [
                tm("Daily Alerts", "400 -> 14", "ok"),
                tm("True Pos", "89%", "ok"),
                tm("Log Canary", "< 60s Lag", "ok"),
              ],
              stages: [
                st("bad", "1500 Alerts/d", "SOC Burnout!", "error", "Noise"),
                st("dac", "Sigma as Code", "Tuned & Tested", "active", "89% TP"),
                st("ok", "14 Crisp P1s", "Zero Misses", "done"),
              ],
              inspect: [
                kv("alerts_per_day", "14", true),
                kv("true_positive", "89%"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-14-endpoint-detection-edr",
          4,
          "Endpoint Detection & Response (EDR)",
          "yaml",
          `process_tree = [
    {"proc": "winword.exe", "child": "powershell.exe -enc SQBFAFgA...", "action": "KILL_AND_ISOLATE"},
    {"proc": "code.exe", "child": "git status", "action": "ALLOW"},
]
for p in process_tree:
    print(f"{p['proc']} -> {p['child']} => {p['action']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Why Behavioral EDR Replaced Legacy File-Hash Antivirus",
              explanation:
                "Legacy Antivirus only caught known malware file hashes—attackers bypassed it in 5 seconds by changing 1 byte or running fileless PowerShell directly in RAM! EDR monitors live process trees, memory injection, and syscalls to catch suspicious behavior even with zero file on disk.",
              keyIdea: "EDR watches process behavior (like `winword.exe` spawning `powershell.exe`), defeating fileless malware.",
              whatChanged: [
                "Flagged and blocked encoded PowerShell launched by Office macro",
                "Caught living-off-the-land (`certutil`, `curl`) credential dump attempts",
              ],
              notice: "Attackers routinely abuse built-in admin tools ('Living off the Land')—only process-tree telemetry catches them!",
              code: `# Behavioral EDR rule: Office parent spawning script interpreter!
parent_process: ["winword.exe", "excel.exe"]
child_process:  ["powershell.exe", "cmd.exe", "bash"]
action:         terminate_process_and_alert`,
              activeLines: [2, 3, 4],
              packet: "Process Tree EDR",
              telemetry: [
                tm("Fileless Catch", "Memory + Tree", "ok"),
                tm("Block Speed", "< 200 ms", "ok"),
                tm("Hash Bypass", "Ineffective", "ok"),
              ],
              stages: [
                st("doc", "winword.exe", "Opened Invoice", "done"),
                st("ps", "powershell -enc", "Suspicious Child", "error", "Blocked!"),
                st("edr", "EDR Kernel", "Killed & Alerted", "active", "<200ms"),
              ],
              inspect: [
                kv("detection_basis", "Process Behavior", true),
                kv("fileless_caught", "True"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. One-Click Host Isolation & Remote Forensic Triage",
              explanation:
                "When EDR confirms active malware on an employee laptop, the SOC hits 'Network Isolate': the laptop's firewall immediately drops all LAN/internet traffic EXCEPT the encrypted management channel back to the EDR console for live forensic triage.",
              keyIdea: "Network isolation freezes lateral spread across the office/VPN while letting responders inspect live memory.",
              whatChanged: [
                "Isolated compromised laptop from corporate network in 3 seconds",
                "Collected volatile process list and browser history over EDR shell",
              ],
              notice: "Pair EDR with MDM/Device Trust so Zero Trust proxies automatically block tokens from any isolated or tampered laptop!",
              code: `edr_response:
  host: "laptop-eng-042"
  network_isolation: ACTIVE (allow_only_edr_control_plane)
  zero_trust_sync:   "mark_device_unhealthy -> revoke SSO"`,
              activeLines: [3, 4],
              packet: "Host Quarantine",
              telemetry: [
                tm("Isolate Time", "3 sec", "ok"),
                tm("Lateral Move", "0 Hosts", "ok"),
                tm("SSO Revoked", "Auto-Synced", "ok"),
              ],
              stages: [
                st("inf", "Infected Host", "Beacon Attempt", "error", "Quarantined"),
                st("iso", "EDR Firewall", "EDR Tunnel Only", "active", "Isolated"),
                st("zt", "Zero Trust", "Blocks SSO", "done"),
              ],
              inspect: [
                kv("isolation_state", "ACTIVE", true),
                kv("lateral_spread", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Unprotected Build Servers & Sensor Tampering",
              explanation:
                "Installing EDR on employee laptops while skipping Linux CI runners, Kubernetes nodes, and jump hosts leaves your highest-value build secrets unmonitored! Enable anti-tamper protection so local admins/malware cannot `kill -9` the EDR agent.",
              keyIdea: "Cover laptops AND Linux servers/containers with tamper-protected EDR/eBPF sensors.",
              whatChanged: [
                "Deployed lightweight eBPF runtime sensors across prod Linux & K8s nodes",
                "Enabled password/policy tamper-lock on all EDR agents",
              ],
              notice: "Alert P1 immediately if any production server's EDR heartbeat goes silent for >15 minutes!",
              code: `edr_coverage_policy:
  endpoints:      "100% Windows/macOS laptops"
  cloud_servers:  "100% Linux VMs + K8s eBPF DaemonSet"
  tamper_protect: enabled`,
              activeLines: [3, 4],
              packet: "Full Fleet EDR",
              telemetry: [
                tm("Server Cover", "100% eBPF", "ok"),
                tm("Anti-Tamper", "Locked", "ok"),
                tm("Silent Agent", "P1 Alert", "ok"),
              ],
              stages: [
                st("bad", "Laptops Only", "CI Runners Blind!", "error", "Gap"),
                st("ebpf", "Linux eBPF", "K8s + VMs Covered", "active", "100% Fleet"),
                st("ok", "Tamper Lock", "Heartbeat Watched", "done"),
              ],
              inspect: [
                kv("server_coverage", "100% eBPF", true),
                kv("tamper_lock", "Enabled"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-15-threat-intel-mitre-mapping",
          4,
          "Threat Intelligence & MITRE ATT&CK Mapping",
          "yaml",
          `rule = {
    "name": "MFA Fatigue -> Cloud Persistence",
    "tactics": ["TA0006_Credential_Access", "TA0003_Persistence"],
    "techniques": ["T1621", "T1098.001"],
}
print("MITRE Mapped Rule:", rule["name"], "| Techniques:", rule["techniques"])`,
          [
            {
              tag: "CONCEPT",
              title: "1. Pyramid of Pain: Behavioral TTPs Beat Brittle IP/Hash IOCs",
              explanation:
                "Attackers change malware file hashes and cloud IPs every hour (bottom of the Pyramid of Pain). Blocking adversary TTPs (Tactics, Techniques & Procedures) at the top of the Pyramid forces attackers to rebuild their entire playbook!",
              keyIdea: "Prioritize behavioral TTP detections over fragile single-IP or single-hash blocklists.",
              whatChanged: [
                "Shifted threat hunting from static IP lists to TTP behavior rules",
                "Caught recompiled attacker payload immediately on technique match",
              ],
              notice: "Still ingest STIX/TAXII IOC feeds for fast automated blocking of known C2 domains, just don't rely on them alone.",
              code: `# Pyramid of Pain (Easy to Change -> Hard to Change):
# 1. File Hashes / IPs (Trivial for attacker to rotate)
# 2. Domain Names / Tools
# 3. TTPs (Behaviors like T1098 Account Manipulation -> Hardest!)`,
              activeLines: [3, 4],
              packet: "TTP Intelligence",
              telemetry: [
                tm("Focus Layer", "TTPs (Top)", "ok"),
                tm("Hash Rotation", "Defeated", "ok"),
                tm("Feed Standard", "STIX / TAXII", "ok"),
              ],
              stages: [
                st("ioc", "IP / Hash IOC", "Rotates Hourly", "done"),
                st("ttp", "Behavior TTP", "Hard to Change", "active", "Top Pyramid"),
                st("det", "Resilient Rule", "Catches Variants", "done"),
              ],
              inspect: [
                kv("target_layer", "TTPs", true),
                kv("feed_format", "STIX 2.1"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Mapping Detection Coverage With MITRE ATT&CK",
              explanation:
                "MITRE ATT&CK organizes adversary behavior into Tactics (WHY: Initial Access, Persistence, Exfiltration) and Techniques (HOW: `T1621` MFA Request Generation, `T1098` Account Manipulation). Mapping every SIEM rule builds a clear coverage heatmap.",
              keyIdea: "MITRE ATT&CK lets security teams measure and close detection gaps against real attacker playbooks.",
              whatChanged: [
                "Mapped SIEM rules onto ATT&CK Navigator heatmap",
                "Identified & closed missing detection for Cloud Storage Exfil (`T1530`)",
              ],
              notice: "You don't need 100% of all 200+ ATT&CK techniques—focus on techniques targeting your actual cloud & OS stack!",
              code: `siem_rule:
  name: "Suspicious IAM Key After MFA Fatigue"
  mitre_tactics:    [TA0006_Credential_Access, TA0003_Persistence]
  mitre_techniques: [T1621, T1098.001]`,
              activeLines: [3, 4],
              packet: "MITRE Heatmap",
              telemetry: [
                tm("Tactics", "2 Chained", "warn"),
                tm("Technique", "T1098.001", "ok"),
                tm("Gap Closed", "T1530 Cloud", "ok"),
              ],
              stages: [
                st("t1", "T1621 MFA", "Push Bombing", "error", "TA0006"),
                st("t2", "T1098.001", "New IAM Key", "error", "TA0003"),
                st("map", "ATT&CK Map", "Chain Caught!", "active", "High Alert"),
              ],
              inspect: [
                kv("tactic", "Persistence", true),
                kv("technique", "T1098.001"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Threat Feeds Without Context Flooding False Positives",
              explanation:
                "Blindly blocking every IP in an unvetted public threat feed can drop legitimate shared CDN/mobile carrier IPs and break real customers! Score IOCs by confidence, age out stale entries after 30 days, and test before blocking.",
              keyIdea: "Expire stale threat IOCs automatically and verify confidence scores before automated blocking.",
              whatChanged: [
                "Added 30-day TTL + confidence >= 85 filter on external IOC feeds",
                "Zero false-positive blocks on shared mobile carrier NAT IPs",
              ],
              notice: "Internal threat intel learned from your own past incidents is often more valuable than generic public feeds!",
              code: `ioc_feed_policy:
  min_confidence_score: 85
  auto_expire_days:     30
  allowlist_protected:  [cdn_edge_ips, corporate_nat]`,
              activeLines: [2, 3, 4],
              packet: "Vetted IOC TTL",
              telemetry: [
                tm("IOC TTL", "30 Days", "ok"),
                tm("Min Score", ">= 85", "ok"),
                tm("False Blocks", "0%", "ok"),
              ],
              stages: [
                st("bad", "Raw Free Feed", "Blocks Mobile IP!", "error", "False Pos"),
                st("vet", "Score >= 85", "+ 30d Expiry", "active", "Curated"),
                st("ok", "Clean Intel", "Zero Outages", "done"),
              ],
              inspect: [
                kv("min_confidence", "85", true),
                kv("ioc_ttl_days", "30"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-16-incident-response-lifecycle",
          4,
          "Incident Response Lifecycle",
          "yaml",
          `phases = ["1.Preparation", "2.Detection", "3.Containment", "4.Eradication", "5.Recovery", "6.Lessons"]
print("NIST 800-61 IR Lifecycle:", " -> ".join(phases))`,
          [
            {
              tag: "CONCEPT",
              title: "1. The 6 Phases of NIST SP 800-61 Incident Response",
              explanation:
                "When a breach hits at 2 AM, improvising destroys forensic evidence and misses backdoors. Disciplined Incident Response follows 6 phases: Preparation -> Detection & Analysis -> Containment -> Eradication -> Recovery -> Lessons Learned.",
              keyIdea: "Prepare runbooks and backups BEFORE an incident; contain first, preserve evidence, then eradicate.",
              whatChanged: [
                "Assigned Incident Commander (IC), Forensics Lead, and Comms Lead",
                "Preserved disk & RAM snapshots of compromised node before termination",
              ],
              notice: "Never immediately `rm -rf` or reboot a compromised host—snapshot memory and disk first for forensics!",
              code: `# NIST SP 800-61 Incident Response Lifecycle
1. Prepare     (runbooks, immutable backups, tabletop drills)
2. Detect      (SIEM/EDR triage, declare severity SEV-1)
3. Contain     (isolate host, snapshot RAM/disk, revoke creds)
4. Eradicate -> 5. Recover -> 6. Blameless Post-Mortem`,
              activeLines: [2, 3, 4],
              packet: "NIST 800-61",
              telemetry: [
                tm("Standard", "NIST 800-61", "ok"),
                tm("Forensics", "Snapshotted", "ok"),
                tm("Commander", "Assigned", "ok"),
              ],
              stages: [
                st("det", "Detect/Triage", "Declare SEV-1", "done"),
                st("cnt", "Contain First", "Isolate + Snap", "active", "Preserve RAM"),
                st("erd", "Eradicate", "Remove Root", "idle"),
                st("rec", "Recover", "Clean Restore", "idle"),
              ],
              inspect: [
                kv("first_action", "Contain + Snapshot", true),
                kv("reboot_before_snap", "Never"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Containment, Credential Rotation & Clean Recovery",
              explanation:
                "Short-term containment stops active bleeding (network-isolate host, block C2). Eradication removes persistence (rogue IAM keys, cron jobs, SSH keys) and patches the entry bug. Recovery rebuilds from clean Golden Images and rotates ALL potentially exposed secrets!",
              keyIdea: "Rebuild compromised servers from clean Golden Images and rotate every credential touched by that host.",
              whatChanged: [
                "Rotated DB passwords, JWT signing keys, and API tokens",
                "Replaced compromised container nodes from fresh verified CI images",
              ],
              notice: "Simply deleting a visible webshell without patching the vulnerability invites re-compromise within hours!",
              code: `recovery_checklist:
  - "Rebuild host from verified immutable Golden Image"
  - "Rotate ALL secrets/keys accessible from compromised host"
  - "Monitor heightened SIEM telemetry for 14 days post-recovery"`,
              activeLines: [2, 3, 4],
              packet: "Clean Rebuild",
              telemetry: [
                tm("Persistence", "0 Backdoors", "ok"),
                tm("Secrets", "100% Rotated", "ok"),
                tm("Watch Mode", "14d Enhanced", "ok"),
              ],
              stages: [
                st("erd", "Patch Entry", "Purge Rogue Keys", "done"),
                st("reb", "Golden Rebuild", "Fresh Image", "active", "Clean Host"),
                st("rot", "Rotate Secrets", "Safe Prod", "done"),
              ],
              inspect: [
                kv("rebuild_mode", "Immutable Golden", true),
                kv("secret_rotation", "Complete"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Blame Culture, Chat Leaks & Untested Tabletop Plans",
              explanation:
                "Blaming an engineer hides root causes; discussing a breach on public channels tips off attackers; and an unpracticed IR PDF fails under stress! Run quarterly tabletop drills, keep sensitive war rooms private, and write blameless post-mortems with tracked CI fixes.",
              keyIdea: "Practice IR tabletop drills quarterly with Legal/Comms, and turn every post-mortem into permanent guardrails.",
              whatChanged: [
                "Conducted quarterly tabletop IR simulation across Eng, SecOps, and Legal",
                "Shipped 2 permanent CI guardrails from blameless post-mortem",
              ],
              notice: "Know regulatory notification clocks (e.g., 72 hours under GDPR) BEFORE an incident occurs!",
              code: `post_mortem:
  incident: INC-512
  root_cause: "Missing CI policy check allowed overly broad role"
  actions: ["Add CODEOWNERS on iam/", "Add automated IaC policy lint"]`,
              activeLines: [3, 4],
              packet: "Blameless RCA",
              telemetry: [
                tm("Tabletop Drill", "Quarterly", "ok"),
                tm("GDPR Clock", "72h Ready", "ok"),
                tm("Repeat Rate", "0%", "ok"),
              ],
              stages: [
                st("bad", "Blame + Panic", "Hides Bugs!", "error", "Anti-Pattern"),
                st("pm", "Blameless RCA", "Fix System", "active", "CI Guard"),
                st("ok", "Quarterly Drill", "Eng + Legal", "done"),
              ],
              inspect: [
                kv("culture", "Blameless", true),
                kv("breach_sla", "72h Runbook"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 5,
      title: "Offensive Security & Vulnerabilities",
      lessons: [
        makeCyberLesson(
          "cy-17-vuln-management-cvss",
          5,
          "Vulnerability Management & CVSS Prioritization",
          "python",
          `cves = [
    {"id": "CVE-A", "cvss": 9.8, "internet_exposed": True,  "kev_exploited": True},
    {"id": "CVE-B", "cvss": 9.8, "internet_exposed": False, "kev_exploited": False},
]
for c in cves:
    sla = "24 Hours (P0)" if (c["internet_exposed"] and c["kev_exploited"]) else "30 Days (Normal)"
    print(f"{c['id']} | CVSS={c['cvss']} | exposed={c['internet_exposed']} -> SLA={sla}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Beyond Raw CVSS Scores: Exploitability & Exposure Context",
              explanation:
                "Every scanner dumps 4,000 CVEs! Relying on raw CVSS 0–10 scores alone treats a 9.8 flaw inside an unreachable offline test utility the same as an actively exploited RCE on your public API gateway. Prioritize by CVSS + EPSS/KEV (active exploit) + Asset Exposure.",
              caption: "Raw Scanner CVEs -> Risk Enrichment (KEV + EPSS + Exposure) -> Actionable Patch SLAs",
              keyIdea: "Risk-Based Vulnerability Management combines CVSS severity, active exploitation (KEV/EPSS), and reachability.",
              whatChanged: [
                "Enriched 4,000 raw CVEs with internet-exposure and KEV exploit status",
                "Focused engineering sprint on the 12 reachable Criticals instead of 400 ghosts",
              ],
              notice: "Reachability analysis checks whether your code actually imports/calls the vulnerable function in a dependency!",
              zones: [
                { id: "scn", label: "SCA / Image Scan", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "ctx", label: "Risk Scoring", fromIdx: 1, toIdx: 1, tone: "amber" },
                { id: "fix", label: "SLA Remediation", fromIdx: 2, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Risk-Based Patch SLAs",
                kind: "cheatsheet",
                rows: [
                  { label: "Exposed + KEV", value: "Patch in 24–48h", badge: "P0 Emergency" },
                  { label: "High Reachable", value: "Patch in 14 Days", badge: "P1 Sprint" },
                  { label: "Internal / Low", value: "30–90 Day Cycle", badge: "Routine" },
                ],
              },
              code: `vuln_priority = {
    "critical_kev_exposed": "24_hours",
    "high_reachable":       "14_days",
    "medium_internal":      "60_days",
}`,
              activeLines: [2, 3, 4],
              packet: "Risk Prioritized",
              telemetry: [
                tm("Raw Noise", "4k -> 12 P0s", "ok"),
                tm("Signals", "CVSS+KEV+Reach", "ok"),
                tm("P0 SLA", "24-48 hrs", "ok"),
              ],
              stages: [
                st("scn", "SCA + Container", "4,000 Findings", "done"),
                st("ctx", "KEV + Exposure", "12 Reachable!", "active", "Prioritized"),
                st("fix", "Owner PR", "Patched 24h", "done"),
              ],
              inspect: [
                kv("prioritization", "CVSS + KEV + Reach", true),
                kv("p0_sla_hours", "24"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Continuous Scanning: Code Deps (SCA), Containers & IaC",
              explanation:
                "Vulnerabilities enter across 3 layers: open-source libraries (SCA / Dependabot), OS packages inside Docker base images (Trivy), and misconfigured cloud Terraform (Checkov). Scan at PR time AND continuously in production registries because new CVEs drop daily!",
              keyIdea: "Scan dependencies in PR CI AND re-scan stored registry images daily for newly disclosed zero-days.",
              whatChanged: [
                "Switched base image from bloated Debian to slim Distroless (-92% OS CVEs)",
                "Automated daily registry rescan alerts owners via SBOM lookup",
              ],
              notice: "Keeping a clean SBOM (Software Bill of Materials) lets you find every service running a newly disclosed CVE in 5 seconds!",
              code: `# Slim Distroless container + automated SBOM lookup
FROM gcr.io/distroless/nodejs22-debian12  # Near-zero OS package CVEs!
# Registry scans SBOM daily against new CVE disclosures`,
              activeLines: [2, 3],
              packet: "SBOM + Distroless",
              telemetry: [
                tm("Base CVEs", "-92% Slim", "ok"),
                tm("Daily Rescan", "Active", "ok"),
                tm("SBOM Lookup", "< 5 sec", "ok"),
              ],
              stages: [
                st("pr", "PR CI Scan", "SCA + IaC Gate", "done"),
                st("reg", "Registry Scan", "Daily CVE Feed", "active", "SBOM Match"),
                st("slm", "Distroless", "Minimal Attack", "done"),
              ],
              inspect: [
                kv("base_reduction", "-92% CVEs", true),
                kv("sbom_tracked", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Unpatched Zero-Days Without Virtual Patching",
              explanation:
                "When a brand-new critical CVE drops on Friday and an official library patch takes 48 hours to test, leaving production exposed until Monday invites automated mass-exploitation! Apply a temporary WAF/IPS virtual patch immediately while engineers ship the real fix.",
              keyIdea: "Use WAF virtual patching as an immediate emergency shield while engineering ships the permanent code fix.",
              whatChanged: [
                "Deployed WAF edge rule blocking exploit payload within 30 minutes",
                "Engineered & tested permanent library upgrade over the next 12 hours",
              ],
              notice: "Track exceptions with strict expiration dates—a temporary WAF rule must never replace patching the code permanently!",
              code: `# Emergency 2-step zero-day response:
# T+30m: Deploy temporary WAF virtual patch at edge
# T+12h: Ship tested dependency upgrade + remove temporary rule`,
              activeLines: [2, 3],
              packet: "Virtual Patch",
              telemetry: [
                tm("Edge Shield", "30 min", "ok"),
                tm("Code Fix", "12 hours", "ok"),
                tm("Exception TTL", "Bounded", "ok"),
              ],
              stages: [
                st("cve", "0-Day Drops", "Mass Scans!", "error", "Urgent"),
                st("waf", "Virtual Patch", "Edge Blocked", "active", "T+30m"),
                st("ok", "Code Patched", "Permanent Fix", "done"),
              ],
              inspect: [
                kv("virtual_patch_min", "30", true),
                kv("perm_fix_hr", "12"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-18-penetration-testing-lifecycle",
          5,
          "Penetration Testing Lifecycle",
          "yaml",
          `pentest_phases = [
    "1. Scoping & Rules of Engagement",
    "2. Reconnaissance & Attack Surface Mapping",
    "3. Exploitation & Chaining Logic Flaws",
    "4. Reporting (PoC + Risk + Fix)",
    "5. Retesting & Regression Guardrails",
]
for p in pentest_phases:
    print(p)`,
          [
            {
              tag: "CONCEPT",
              title: "1. What Automated Scanners Miss (Why Humans Pentest)",
              explanation:
                "Automated vulnerability scanners spot missing headers and old libraries, but they cannot understand business logic—like changing `tenant_id` in a GraphQL payload (IDOR), chaining a password reset bug with a race condition, or skipping checkout payment steps!",
              keyIdea: "Pentests uncover business-logic flaws and multi-step exploit chains that automated scanners miss.",
              whatChanged: [
                "Pentester chained low-severity info leak + IDOR into full tenant takeover",
                "Fixed logic flaw and added automated integration test for that exact path",
              ],
              notice: "Prepare clear test accounts across roles (Admin, Member, Tenant B) before a pentest starts so testers maximize coverage!",
              code: `# Classic Business-Logic Flaw missed by automated scanners:
# POST /api/v1/refund { "order_id": "other_tenant_ord_99", "amount": 500 }
# Scanner sees 200/400 JSON; Human tester proves Cross-Tenant IDOR!`,
              activeLines: [2, 3],
              packet: "Logic Flaw Hunt",
              telemetry: [
                tm("Focus", "Business Logic", "ok"),
                tm("Exploit Chain", "Multi-Step", "warn"),
                tm("Scanner Gap", "Closed", "ok"),
              ],
              stages: [
                st("scn", "Auto Scanner", "Missed Logic", "done"),
                st("pen", "Human Pentest", "Chains IDOR!", "active", "Logic Flaw"),
                st("fix", "Code Fix + Test", "Verified Safe", "done"),
              ],
              inspect: [
                kv("pentest_value", "Logic + Chaining", true),
                kv("test_roles", "Admin, User, TenantB"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Rules of Engagement, Recon, Exploitation & Retest",
              explanation:
                "Every professional pentest follows strict Rules of Engagement (approved scope, staging vs prod windows, emergency stop contact), followed by Recon, Exploitation, clear PoC Reporting, and mandatory Retesting once fixes ship.",
              keyIdea: "Never run unapproved offensive tests—scope, authorization, and post-fix retesting are mandatory.",
              whatChanged: [
                "Defined explicit in-scope domains, excluded DoS, and emergency contact",
                "Retested all 4 High findings after PR merges to confirm 100% closure",
              ],
              notice: "Gray-box pentesting (giving testers OpenAPI specs + non-admin test accounts) yields 3x deeper findings than blind black-box tests!",
              code: `rules_of_engagement:
  mode:         gray_box_with_openapi_spec
  in_scope:     ["https://staging-api.example.com"]
  out_of_scope: ["volumetric_dos", "phishing_employees"]
  retest_sla:   "within_30_days_of_report"`,
              activeLines: [2, 3, 4, 5],
              packet: "Gray-Box RoE",
              telemetry: [
                tm("Mode", "Gray-Box", "ok"),
                tm("DoS Excluded", "Safe Ops", "ok"),
                tm("Retest", "Verified Closed", "ok"),
              ],
              stages: [
                st("roe", "Scope & RoE", "Signed Auth", "done"),
                st("exp", "Recon & Exploit", "PoC Verified", "active", "Gray-Box"),
                st("ret", "Fix & Retest", "100% Closed", "done"),
              ],
              inspect: [
                kv("mode", "Gray-Box", true),
                kv("retest_verified", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Annual PDF Shelfware & Fixing Only Symptoms",
              explanation:
                "Fixing ONE reported `/orders/{id}` IDOR endpoint while ignoring 14 sibling endpoints with the exact same missing tenant check wastes the entire pentest! Always audit the entire class of bugs and add CI regression tests.",
              keyIdea: "Fix the root pattern across ALL endpoints and convert every pentest finding into an automated CI test.",
              whatChanged: [
                "Audited all 18 routes for missing tenant ownership checks, fixing 3 more",
                "Added automated cross-tenant authorization test suite in Vitest/Pytest",
              ],
              notice: "Also pair annual pentests with a clear Vulnerability Disclosure Policy (`/.well-known/security.txt`) for ethical researchers!",
              code: `# Convert every pentest finding into a permanent automated CI test!
def test_cannot_read_other_tenant_order():
    res = client.get("/orders/tenant_b_1", headers=tenant_a_token)
    assert res.status_code in (403, 404)`,
              codeLang: "python",
              activeLines: [2, 3, 4],
              packet: "CI Regression Test",
              telemetry: [
                tm("Sibling Audit", "18 Routes Checked", "ok"),
                tm("CI Guard", "Permanent Test", "ok"),
                tm("security.txt", "Published", "ok"),
              ],
              stages: [
                st("bad", "1 Endpoint Fix", "14 Siblings Open!", "error", "Symptom Fix"),
                st("aud", "Class Audit", "Central Guard", "active", "All Routes"),
                st("ok", "CI Test Added", "Never Regresses", "done"),
              ],
              inspect: [
                kv("root_pattern_fix", "All 18 Routes", true),
                kv("regression_test", "Added in CI"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-19-social-engineering-phishing",
          5,
          "Social Engineering & Phishing Defense",
          "yaml",
          `auth_methods = [
    {"method": "SMS / 6-Digit TOTP", "phishable_by_aitm": True},
    {"method": "FIDO2 Passkey / Hardware Key", "phishable_by_aitm": False},
]
for a in auth_methods:
    print(f"{a['method']:28s} | phishable_by_proxy={a['phishable_by_aitm']}")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Modern Phishing: AiTM Reverse Proxies & MFA Fatigue",
              explanation:
                "Attackers no longer just send typosquatted emails hoping for a static password. Adversary-in-the-Middle (AiTM) phishing proxies steal live session cookies AND 6-digit TOTP codes in real time—or spam push notifications at 2 AM until a sleepy employee taps 'Approve'!",
              keyIdea: "Standard SMS/TOTP and blind 'Approve' push prompts can be bypassed by modern AiTM phishing kits.",
              whatChanged: [
                "Demonstrated how AiTM proxy captures session cookies past TOTP MFA",
                "Replaced blind push approvals with number-matching + FIDO2 keys",
              ],
              notice: "Even the sharpest engineer can be tricked once on a bad day—technical controls must catch human mistakes!",
              code: `# Why 6-digit TOTP fails against AiTM reverse proxies:
User -> evil-login-proxy.com -> Real IdP
# Proxy forwards 6-digit code, grabs final SSO session cookie!`,
              activeLines: [2, 3],
              packet: "AiTM Proxy Risk",
              telemetry: [
                tm("TOTP / SMS", "Phishable", "bad"),
                tm("Push Fatigue", "Risky", "warn"),
                tm("Cookie Theft", "Real-Time", "bad"),
              ],
              stages: [
                st("usr", "User Clicks", "evil-login.com", "done"),
                st("pxy", "AiTM Proxy", "Steals Cookie!", "error", "TOTP Bypass"),
                st("idp", "Real IdP", "Session Hijack", "error"),
              ],
              inspect: [
                kv("totp_aitm_safe", "False", true),
                kv("attack_vector", "AiTM Reverse Proxy"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. FIDO2 / WebAuthn Cryptographic Origin Binding",
              explanation:
                "FIDO2 Hardware Keys and Passkeys defeat AiTM phishing mathematically: the browser signs the login challenge bound strictly to the REAL domain (`login.company.com`). Even if a user types their password on `evil-login-proxy.com`, the key refuses to sign!",
              keyIdea: "FIDO2 WebAuthn binds authentication cryptographically to the exact genuine domain—making AiTM useless.",
              whatChanged: [
                "Rolled out FIDO2 hardware keys / platform Passkeys across 100% of staff",
                "AiTM phishing simulation success rate dropped from 18% to 0%",
              ],
              notice: "Always require FIDO2 + registered device certificate for admin portals, Git, and cloud consoles!",
              code: `# WebAuthn / FIDO2 verifies exact cryptographic origin:
assertion_origin = "https://login.evil-proxy.com"
expected_rp_id   = "login.company.com"
# Origin mismatch -> Hardware key REFUSES to sign!`,
              activeLines: [2, 3, 4],
              packet: "FIDO2 Origin Lock",
              telemetry: [
                tm("AiTM Phish", "0% Success", "ok"),
                tm("Origin Bound", "Cryptographic", "ok"),
                tm("MFA Standard", "FIDO2", "ok"),
              ],
              stages: [
                st("pxy", "Fake Domain", "evil-proxy.com", "done"),
                st("fdo", "FIDO2 Key", "Origin Mismatch!", "active", "Refuses Sign"),
                st("ok", "Account Safe", "0% Hijack", "done"),
              ],
              inspect: [
                kv("fido2_phish_proof", "True", true),
                kv("rp_id_check", "Cryptographic"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Helpdesk Social Engineering & Punitive Training",
              explanation:
                "Attackers frequently call IT Helpdesks pretending to be locked-out executives asking to 'reset my FIDO2 key'! Require out-of-band video/manager verification for MFA resets—and build a positive 'Report Phish' button culture instead of shaming employees.",
              keyIdea: "Harden IT Helpdesk MFA-reset verification and reward fast suspicious-email reporting.",
              whatChanged: [
                "Enforced mandatory live video ID + manager check for any MFA reset",
                "Added 1-click 'Report Phish' button that auto-purges matching mail org-wide",
              ],
              notice: "Never test your team with cruel fake layoff/bonus phishing traps—keep simulations educational and supportive.",
              code: `helpdesk_mfa_reset_policy:
  verify_identity: "Live video call + government/employee badge + manager ack"
  cooldown_alert:  "Notify user's primary email & Team Chat on any MFA change"`,
              activeLines: [2, 3],
              packet: "Helpdesk Guard",
              telemetry: [
                tm("Reset Verify", "Video + Mgr", "ok"),
                tm("Phish Report", "1-Click Purge", "ok"),
                tm("Culture", "Blameless", "ok"),
              ],
              stages: [
                st("bad", "Voice Call", "Reset MFA Now!", "error", "Vishing"),
                st("vrf", "Video + Mgr", "Identity Proven", "active", "Verified"),
                st("ok", "1-Click Purge", "Org Protected", "done"),
              ],
              inspect: [
                kv("mfa_reset_gate", "Video + Manager", true),
                kv("auto_purge", "Enabled"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-20-malware-ransomware-mechanics",
          5,
          "Malware & Ransomware Mechanics",
          "yaml",
          `backup_rule = {
    "copies": 3,
    "media_types": 2,
    "offsite": 1,
    "immutable_worm": True,   # Cannot be deleted even by compromised admin!
    "tested_restore": True,
}
print("3-2-1-1-0 Ransomware-Proof Backup:", backup_rule)`,
          [
            {
              tag: "CONCEPT",
              title: "1. How Ransomware Escalates: Access -> Lateral -> Encrypt & Extort",
              explanation:
                "Modern ransomware doesn't encrypt 1 laptop immediately. Attackers gain a foothold (phish or unpatched VPN), dump credentials, spread quietly for days to domain controllers and backups, exfiltrate sensitive files (Double Extortion), and THEN detonate encryption everywhere simultaneously.",
              keyIdea: "Ransomware targets backups FIRST before encrypting production—breaking the chain early saves the company.",
              whatChanged: [
                "Mapped 4-stage ransomware kill chain from initial access to double extortion",
                "Blocked credential dumping (`LSASS` protection) and lateral SMB/WinRM movement",
              ],
              notice: "Even if you recover from backups cleanly, stolen unencrypted files fuel extortion—which is why egress filtering and DLP matter!",
              code: `# Ransomware Kill Chain -> Defender Chokepoints:
1. Initial Access  -> Patch edge VPN + FIDO2 MFA
2. Cred Dump/Pivot -> EDR + Micro-segmentation + ZSP
3. Destroy Backups -> Immutable WORM Vault (Object Lock)
4. Mass Encrypt    -> EDR behavioral canary trip & isolate`,
              activeLines: [2, 3, 4, 5],
              packet: "Kill Chain Break",
              telemetry: [
                tm("Dwell Time", "Stopped Early", "ok"),
                tm("Cred Guard", "LSASS Protected", "ok"),
                tm("Backups", "Immutable", "ok"),
              ],
              stages: [
                st("acc", "Initial Phish", "Stopped FIDO2", "done"),
                st("piv", "Lateral Pivot", "Blocked MicroSeg", "active", "Chokepoint"),
                st("bkp", "Backup Target", "WORM Locked", "done"),
              ],
              inspect: [
                kv("kill_chain_stops", "MFA + MicroSeg + WORM", true),
                kv("double_extort", "Egress Blocked"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. 3-2-1-1-0 Immutable Backups Defeat Extortion Completely",
              explanation:
                "Standard online backups mounted to the same admin account get encrypted or deleted first! Follow 3-2-1-1-0: 3 copies, 2 media types, 1 offsite, 1 immutable/air-gapped (WORM Object Lock so even root cannot delete before expiry), and 0 restore errors on regular drills.",
              keyIdea: "Immutable WORM backups in an isolated security vault guarantee you never have to pay a ransom.",
              whatChanged: [
                "Stored daily backups in separate vault account with 30-day Object Lock",
                "Verified full database + app recovery in monthly clean-room restore test",
              ],
              notice: "Never join your backup storage vault to the same corporate Active Directory / IdP admin group as production!",
              code: `immutable_backup_vault:
  account:          isolated_security_backup_vault
  object_lock_mode: COMPLIANCE  # Even account root CANNOT delete early!
  lock_days:        30
  restore_drill:    monthly_verified_zero_errors`,
              activeLines: [2, 3, 5],
              packet: "WORM 3-2-1-1-0",
              telemetry: [
                tm("Delete Proof", "WORM Lock", "ok"),
                tm("Vault Scope", "Isolated Acct", "ok"),
                tm("Restore Errors", "0 Tested", "ok"),
              ],
              stages: [
                st("prd", "Prod Data", "Hourly Snapshot", "done"),
                st("wrm", "WORM Vault", "Compliance Lock", "active", "Undeletable"),
                st("rst", "Monthly Test", "0 Errors Proven", "done"),
              ],
              inspect: [
                kv("object_lock", "COMPLIANCE 30d", true),
                kv("pattern", "3-2-1-1-0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Re-Infecting Clean Systems From Compromised Backups",
              explanation:
                "Restoring yesterday's backup straight onto production without fixing the entry vulnerability—or restoring a snapshot that already contains dormant malware—triggers immediate re-encryption!",
              keyIdea: "Eradicate the entry vulnerability first and scan restored snapshots in an isolated clean-room before going live.",
              whatChanged: [
                "Scanned restored snapshot in isolated clean-room staging environment",
                "Patched initial edge CVE and rotated all AD/cloud secrets before cutover",
              ],
              notice: "Keep offline hard copies of critical recovery runbooks and vendor phone numbers—ransomware may take down your wiki and chat!",
              code: `# Safe Post-Ransomware Restore Order:
# 1. Patch root entry vector + rotate ALL credentials
# 2. Restore backup into isolated clean-room & scan with EDR
# 3. Cut over cleanly to fresh Golden Infrastructure`,
              activeLines: [2, 3, 4],
              packet: "Clean-Room Restore",
              telemetry: [
                tm("Re-Infection", "0%", "ok"),
                tm("Clean-Room", "EDR Scanned", "ok"),
                tm("Offline Docs", "Printed/Safe", "ok"),
              ],
              stages: [
                st("bad", "Blind Restore", "Re-Encrypted!", "error", "Dormant Rat"),
                st("cln", "Clean-Room", "Scan + Patch", "active", "Verified"),
                st("ok", "Safe Cutover", "Fresh Infra", "done"),
              ],
              inspect: [
                kv("clean_room_scan", "Mandatory", true),
                kv("offline_runbook", "Available"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 6,
      title: "Governance, Risk & Privacy",
      lessons: [
        makeCyberLesson(
          "cy-21-security-frameworks-compliance",
          6,
          "Security Frameworks (NIST CSF, ISO 27001, SOC 2)",
          "yaml",
          `evidence = {
    "mfa_100pct": True,
    "pr_peer_reviewed": True,
    "backups_tested": True,
    "ir_tabletop_done": True,
}
print("SOC 2 Type II Readiness:", "AUDIT_READY" if all(evidence.values()) else "GAPS_FOUND")`,
          [
            {
              tag: "CONCEPT",
              title: "1. How NIST CSF, ISO 27001 & SOC 2 Map Together",
              explanation:
                "Security frameworks organize engineering controls instead of reinventing wheels: NIST CSF 2.0 structures security into 6 functions (Govern, Identify, Protect, Detect, Respond, Recover), ISO 27001 certifies a global Information Security Management System (ISMS), and SOC 2 proves operational controls to enterprise buyers.",
              caption: "One Automated Control Set -> Mapped Cleanly Across NIST CSF, ISO 27001 & SOC 2 Type II",
              keyIdea: "Map technical controls once to satisfy NIST CSF, ISO 27001, and SOC 2 without duplicate work.",
              whatChanged: [
                "Mapped Git branch protection, FIDO2 MFA, and encryption once across 3 frameworks",
                "Eliminated redundant spreadsheets during enterprise security questionnaires",
              ],
              notice: "SOC 2 Type I checks controls at one snapshot date; Type II proves controls operated continuously over 6–12 months!",
              zones: [
                { id: "ctl", label: "Live Tech Controls", fromIdx: 0, toIdx: 0, tone: "sky" },
                { id: "frm", label: "Unified Mapping", fromIdx: 1, toIdx: 2, tone: "emerald" },
              ],
              noteCard: {
                title: "Major Security Frameworks",
                kind: "cheatsheet",
                rows: [
                  { label: "NIST CSF 2.0", value: "6 Core Functions", badge: "Roadmap" },
                  { label: "ISO 27001", value: "Global ISMS Cert", badge: "Intl Buyers" },
                  { label: "SOC 2 Type II", value: "6-12m Audit Proof", badge: "SaaS Trust" },
                ],
              },
              code: `unified_controls:
  access_mfa:    { nist: "PR.AA", iso: "A.8.5", soc2: "CC6.1" }
  change_review: { nist: "PR.PS", iso: "A.8.32", soc2: "CC8.1" }
  ir_recovery:   { nist: "RC.RP", iso: "A.5.30", soc2: "A1.2" }`,
              activeLines: [2, 3, 4],
              packet: "Map Once",
              telemetry: [
                tm("Audit Type", "SOC 2 Type II", "ok"),
                tm("ISO 27001", "Mapped", "ok"),
                tm("NIST CSF", "2.0 Aligned", "ok"),
              ],
              stages: [
                st("ctl", "Live Controls", "MFA + PR + Bkp", "done"),
                st("map", "Control Map", "1 Set -> 3 Stds", "active", "Unified"),
                st("aud", "Clean Report", "Enterprise Trust", "done"),
              ],
              inspect: [
                kv("frameworks", "NIST, ISO, SOC 2", true),
                kv("soc2_mode", "Type II"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Continuous Compliance-as-Code & Automated Evidence",
              explanation:
                "Instead of panicking for 3 weeks taking manual screenshots before audit day, Compliance-as-Code polls Git, IdP, and Cloud APIs daily—collecting live proof that 100% of PRs had reviews, 100% of staff use MFA, and 100% of volumes are encrypted.",
              keyIdea: "Automate compliance evidence collection directly from CI/CD, IdP, and cloud posture APIs.",
              whatChanged: [
                "Connected continuous evidence collector to Git, IdP, and Cloud APIs",
                "Audit preparation dropped from 3 weeks to hours",
              ],
              notice: "Automated daily posture checks catch drifted controls (like someone disabling branch protection) the same day!",
              code: `automated_evidence_checks:
  - "git.branch_protection.require_reviews == true"
  - "idp.users_without_fido2_mfa == 0"
  - "cloud.unencrypted_storage_volumes == 0"`,
              activeLines: [2, 3, 4],
              packet: "Auto Evidence",
              telemetry: [
                tm("Drift Catch", "Daily Auto", "ok"),
                tm("Manual Screen", "0 Needed", "ok"),
                tm("Prep Time", "Hours", "ok"),
              ],
              stages: [
                st("api", "Git + IdP API", "Query Live State", "done"),
                st("evd", "Auto Evidence", "12-Month Trail", "active", "Continuous"),
                st("ok", "Zero Drift", "100% Passing", "done"),
              ],
              inspect: [
                kv("evidence_mode", "Automated API", true),
                kv("drift_check", "Daily"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Checkbox Compliance That Fails Real Attacks",
              explanation:
                "A clean PDF audit report won't stop ransomware if critical CVEs go unpatched or backups were never tested! Treat compliance as the minimum floor—prove real resilience through automated patching, bug bounties, and live drills.",
              keyIdea: "Compliance proves minimum governance; real security proves controls hold up under live adversary pressure.",
              whatChanged: [
                "Paired compliance checks with quarterly Purple Team and IR tabletop drills",
                "Linked exception waivers to mandatory risk-owner sign-off and 90d expiry",
              ],
              notice: "Never silently ignore a failing control—document compensating controls and a dated remediation ticket.",
              code: `# Beyond Checkbox Compliance:
# 1. Compliance = minimum baseline
# 2. Resilience = continuous CVE patch + live IR/backup drills`,
              activeLines: [2, 3],
              packet: "Real Resilience",
              telemetry: [
                tm("Drills", "Quarterly", "ok"),
                tm("Waiver TTL", "90d Max", "ok"),
                tm("Posture", "Verified Live", "ok"),
              ],
              stages: [
                st("bad", "Paper Audit", "Fails Breach!", "error", "Checkbox"),
                st("drl", "Live Drills", "Eng + SecOps", "active", "Quarterly"),
                st("ok", "True Posture", "Audit + Secure", "done"),
              ],
              inspect: [
                kv("posture_check", "Continuous + Drills", true),
                kv("waiver_expiry", "90 days"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-22-data-classification-dlp",
          6,
          "Data Classification & Data Loss Prevention (DLP)",
          "python",
          `import re
def dlp_scan(text):
    if re.search(r"\\b\\d{3}-\\d{2}-\\d{4}\\b", text):
        return "BLOCKED: SSN pattern detected in outbound channel"
    if "sk_live_" in text:
        return "BLOCKED: Production API key detected"
    return "ALLOW: Clean payload"

print(dlp_scan("Release notes v2.1 ready"))
print(dlp_scan("Customer SSN 123-45-6789 attached"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. 4-Tier Data Classification Drives Encryption & Access Rules",
              explanation:
                "You cannot protect every byte equally without bankrupting teams. Classify data into 4 clear tiers—Public, Internal, Confidential (PII/Financial), and Restricted (Keys/PCI/PHI)—each with explicit encryption, sharing, and retention rules.",
              keyIdea: "Data classification aligns security friction directly to business sensitivity.",
              whatChanged: [
                "Tagged databases and buckets with 4-tier classification labels",
                "Restricted external link sharing on Confidential and Restricted files",
              ],
              notice: "Automate discovery classifiers across buckets and warehouses—manual spreadsheets go stale immediately!",
              code: `data_tiers:
  public:       { sharing: "open",       encryption: "TLS" }
  internal:     { sharing: "org_sso",    encryption: "AES-256" }
  confidential: { sharing: "need_know",  encryption: "CMK + Masking" }
  restricted:   { sharing: "strict_acl", encryption: "HSM + DLP Block" }`,
              activeLines: [2, 3, 4, 5],
              packet: "4-Tier Classify",
              telemetry: [
                tm("Tiers", "4 Clear", "ok"),
                tm("Discovery", "Auto-Tagged", "ok"),
                tm("Over-Share", "Blocked", "ok"),
              ],
              stages: [
                st("scn", "Data Scanner", "Finds PII/Keys", "done"),
                st("tag", "4-Tier Label", "Conf / Restrict", "active", "Classified"),
                st("pol", "Enforce Rules", "Mask + Encrypt", "done"),
              ],
              inspect: [
                kv("tiers", "Public/Int/Conf/Restr", true),
                kv("auto_discovery", "Enabled"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. DLP Controls Stop Accidental Leaks Across Email, Chat & AI",
              explanation:
                "Most data leaks aren't Hollywood spies—an engineer pastes a CSV of customer emails into a public AI prompt or emails a spreadsheet to the wrong recipient! DLP inspects outbound email, cloud drives, USB, and browser AI prompts to warn or block PII/secret exfiltration.",
              keyIdea: "DLP catches accidental PII/secret leaks across email, file sharing, endpoints, and GenAI prompts.",
              whatChanged: [
                "Enabled browser DLP warning/blocking when pasting PII into external AI",
                "Blocked unapproved public 'Anyone with link' sharing on Confidential drives",
              ],
              notice: "Also enforce strict Data Retention & Disposal schedules—data you legally delete after 3 years can NEVER be breached in year 5!",
              code: `dlp_policies:
  - { channel: "external_email", match: "SSN|Card|SecretKey", action: "block_and_notify" }
  - { channel: "public_ai_web",  match: "Confidential_Label", action: "block_paste" }`,
              activeLines: [2, 3],
              packet: "DLP Guard",
              telemetry: [
                tm("Leak Blocks", "Real-Time", "ok"),
                tm("GenAI Guard", "Active", "ok"),
                tm("Retention", "Min Stored", "ok"),
              ],
              stages: [
                st("out", "Outbound Copy", "SSN / API Key", "error", "PII Match"),
                st("dlp", "DLP Engine", "Blocks & Logs", "active", "Prevented"),
                st("ai", "Safe Internal", "Private AI OK", "done"),
              ],
              inspect: [
                kv("dlp_channels", "Mail + Drive + AI", true),
                kv("retention_min", "Enforced"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Over-Strict DLP Causing Shadow IT Workarounds",
              explanation:
                "Blocking every external paste without offering an approved secure alternative drives staff to personal Gmail and phones! Deploy DLP in Monitor/Coach mode first, provide fast approved internal tools (like your private AI Foundry), and enforce strict blocks only on high-confidence patterns.",
              keyIdea: "Pair high-confidence DLP blocks with fast approved internal tools so staff never turn to Shadow IT.",
              whatChanged: [
                "Launched private internal AI Foundry alongside browser DLP",
                "Tuned DLP regexes in Audit mode for 30 days to cut false blocks 90%",
              ],
              notice: "Never skip data minimization: collect only fields you truly need so compliance scope stays small!",
              code: `# DLP Success Formula:
# 1. Audit/Coach mode 30d -> tune false positives
# 2. Provide fast private alternative (Internal AI / Secure Share)
# 3. Enforce hard block on high-confidence secrets & PII`,
              activeLines: [2, 3, 4],
              packet: "Coach -> Enforce",
              telemetry: [
                tm("False Blocks", "-90%", "ok"),
                tm("Shadow IT", "Avoided", "ok"),
                tm("Data Min", "Active", "ok"),
              ],
              stages: [
                st("bad", "Blind Block", "Uses Personal!", "error", "Shadow IT"),
                st("cch", "Coach + Tool", "Private AI Ready", "active", "90% Less FP"),
                st("ok", "Clean Enforce", "High Confidence", "done"),
              ],
              inspect: [
                kv("rollout_mode", "Audit -> Coach -> Block", true),
                kv("shadow_it_risk", "Low"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-23-third-party-vendor-risk",
          6,
          "Third-Party Vendor Risk Management",
          "yaml",
          `vendor = {
    "name": "analytics_saas",
    "data_tier": "Confidential_PII",
    "soc2_type2": True,
    "sso_scim": True,
    "oauth_scopes": ["read:orders_anonymized"], # Least privilege!
}
print("Vendor Risk Tier:", "APPROVED" if vendor["soc2_type2"] and vendor["sso_scim"] else "BLOCKED")`,
          [
            {
              tag: "CONCEPT",
              title: "1. Supply-Chain Risk: Your Security Extends to Every SaaS Vendor",
              explanation:
                "Even if your own Kubernetes cluster is spotless, a breach at your HR payroll SaaS, marketing tool, or OAuth integration exposes your users! Tier vendors by blast radius (Critical/High/Low) based on whether they touch Confidential data or prod networks.",
              keyIdea: "Tier third-party vendors by data sensitivity and production access before granting contracts or OAuth tokens.",
              whatChanged: [
                "Classified incoming SaaS vendors into High (PII/Prod) vs Low (No PII)",
                "Fast-tracked low-risk tools while enforcing deep review on PII vendors",
              ],
              notice: "Never send a 300-question security spreadsheet to a free icon plugin—tier review depth to actual risk!",
              code: `vendor_risk_tiers:
  tier_1_high: "Touches PII/Prod -> Require SOC 2 Type II + SSO + DPA"
  tier_2_med:  "Internal data    -> Require SSO + Security Questionnaire"
  tier_3_low:  "Public/No data   -> Fast-track 1-day approval"`,
              activeLines: [2, 3, 4],
              packet: "Tiered TPRM",
              telemetry: [
                tm("Review Fit", "Risk-Tiered", "ok"),
                tm("High Tier", "SOC 2 + DPA", "ok"),
                tm("Fast Track", "Low-Risk 1d", "ok"),
              ],
              stages: [
                st("int", "Intake Form", "What Data?", "done"),
                st("tir", "Risk Tiering", "Tier 1 PII/Prod", "active", "Deep Check"),
                st("apr", "Scoped Grant", "DPA + SSO", "done"),
              ],
              inspect: [
                kv("tier_1_req", "SOC 2 II + SSO + DPA", true),
                kv("tier_3_sla", "1 day"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Technical Guardrails: Least-Privilege OAuth, Webhooks & Offboarding",
              explanation:
                "Paper questionnaires only verify promises—technical controls limit actual blast radius! Restrict vendor OAuth integrations to minimal scopes (read-only vs full admin), verify signed webhooks, enforce SSO/SCIM, and document a vendor offboarding kill-switch.",
              keyIdea: "Enforce technical isolation (minimal OAuth scopes, SSO, separate API keys) regardless of how trusted a vendor looks.",
              whatChanged: [
                "Downgraded SaaS OAuth grant from `admin:org` to `read:events_only`",
                "Required SSO + SCIM and verified Data Processing Agreement (DPA) breach SLA",
              ],
              notice: "Require 24–72 hour security breach notification clauses inside every Tier-1 vendor DPA contract!",
              code: `vendor_tech_controls:
  oauth_scopes:   ["read:events_only"] # NEVER 'admin:*' unless mandatory!
  auth_standard:  "SSO + SCIM"
  breach_clause:  "Notify within 48 hours of confirmed incident"`,
              activeLines: [2, 3, 4],
              packet: "Minimal Vendor Scope",
              telemetry: [
                tm("OAuth Scope", "Read-Only", "ok"),
                tm("SSO + SCIM", "Enforced", "ok"),
                tm("Breach SLA", "48h Contract", "ok"),
              ],
              stages: [
                st("oau", "OAuth Gate", "Block admin:*", "done"),
                st("sso", "SSO + SCIM", "Central Control", "active", "Least Priv"),
                st("dpa", "Signed DPA", "48h Breach SLA", "done"),
              ],
              inspect: [
                kv("oauth_policy", "Minimal Scope", true),
                kv("breach_notify_hr", "48"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "3. Watch Out: Shadow SaaS OAuth Apps & Stale Offboarded Vendors",
              explanation:
                "Employees clicking 'Sign in with Company SSO' on random AI note-takers silently grant third-party OAuth apps read access to emails and calendars! Block unapproved OAuth app consent in your IdP and revoke tokens the day a vendor contract ends.",
              keyIdea: "Disable unapproved user OAuth app consent org-wide and run a strict vendor-termination revocation checklist.",
              whatChanged: [
                "Locked IdP OAuth app consent behind IT/Security admin approval",
                "Revoked API keys, webhooks, and S3 exports for 6 retired vendors",
              ],
              notice: "Audit active OAuth grants in your IdP quarterly to catch forgotten third-party integrations!",
              code: `# IdP OAuth Consent Guardrail:
user_consent_to_unverified_apps: BLOCKED
on_vendor_offboard: ["revoke_oauth", "delete_api_keys", "confirm_data_deletion"]`,
              activeLines: [2, 3],
              packet: "OAuth App Lock",
              telemetry: [
                tm("Shadow OAuth", "Blocked", "ok"),
                tm("Offboarded", "6 Cleaned", "ok"),
                tm("Quarterly", "OAuth Audit", "ok"),
              ],
              stages: [
                st("bad", "Random App", "Reads All Mail!", "error", "Shadow OAuth"),
                st("lck", "IdP Consent", "Admin Approval", "active", "Locked"),
                st("ok", "Clean Offboard", "Keys Revoked", "done"),
              ],
              inspect: [
                kv("unverified_oauth", "Blocked", true),
                kv("quarterly_audit", "Active"),
              ],
            },
          ]
        ),
      ],
    },
  ],
};
