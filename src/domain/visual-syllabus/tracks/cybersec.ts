import type {
  AppliedStep,
  AppliedVisualLesson,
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
  keyIdea: string;
  whatChanged: string[];
  notice: string;
  code: string;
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
  runnableSnippet: string,
  steps: [StepSpec, StepSpec, StepSpec, StepSpec]
): AppliedVisualLesson {
  return {
    kind: "applied",
    domainKind: "cybersec",
    id,
    moduleNumber,
    title,
    codeLang,
    runnableSnippet,
    steps: steps.map((s) => ({
      tag: s.tag,
      title: s.title,
      explanation: s.explanation,
      keyIdea: s.keyIdea,
      whatChanged: s.whatChanged,
      notice: s.notice,
      code: s.code,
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
    "Cryptography, TLS/PKI, Zero Trust, SSO/OIDC, JIT access, WAF/DDoS, SIEM/SOAR & SOC 2",
  color: "pink",
  modules: [
    {
      moduleNumber: 1,
      title: "Cryptography, TLS & Trust",
      lessons: [
        makeCyberLesson(
          "cy-01-symmetric-asymmetric-crypto",
          1,
          "What Is Cybersecurity? (Encryption & Trust)",
          "python",
          `import hashlib
# Demonstrate hybrid concept: fast symmetric XOR toy + nonce uniqueness
def xor_stream(data: bytes, key: bytes) -> bytes:
    return bytes(b ^ key[i % len(key)] for i, b in enumerate(data))

session_key = hashlib.sha256(b"finpay-ephemeral-secret").digest()
ct = xor_stream(b"transfer:100USD", session_key)
pt = xor_stream(ct, session_key)
print("Ciphertext hex:", ct.hex()[:24], "...")
print("Decrypted:", pt.decode())`,
          [
            {
              tag: "CONCEPT",
              title: "1. Symmetric Encryption (AES-GCM): Blazing Fast Shared Key",
              explanation:
                "Symmetric encryption uses the SAME secret key to encrypt and decrypt. FinPay encrypts gigabytes of settlement files at wire speed using AES-256-GCM (which also verifies tampering via an authentication tag).",
              keyIdea: "Symmetric AES-GCM is 1,000x faster than RSA, but both sides must safely share the secret key first.",
              whatChanged: [
                "AES-256-GCM encrypts payload + generates 128-bit integrity tag",
                "Hardware AES-NI processes >5 GB/sec per CPU core",
              ],
              notice: "Always use AEAD modes (`AES-256-GCM` or `ChaCha20-Poly1305`)—never raw AES-ECB or unauthenticated CBC!",
              code: `# AES-256-GCM: confidentiality + tamper detection (AEAD)
nonce = os.urandom(12) # MUST be unique per encryption!
ciphertext = aesgcm.encrypt(nonce, b"finpay_ledger_row", aad=b"v1")`,
              activeLines: [2, 3],
              packet: "AES-256-GCM",
              telemetry: [
                tm("Speed", "5+ GB/s", "ok"),
                tm("Mode", "AEAD GCM", "ok"),
                tm("Key Problem", "Must Share", "warn"),
              ],
              stages: [
                st("pt", "Plaintext", "FinPay Ledger", "done"),
                st("aes", "AES-256-GCM", "1 Shared Key", "active", "AEAD Tag"),
                st("ct", "Ciphertext", "Tamper-Proof", "done"),
              ],
              inspect: [
                kv("cipher", "AES-256-GCM", true),
                kv("nonce_bits", "96 (unique)"),
                kv("integrity_tag", "128-bit"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Asymmetric Encryption (RSA / ECC): Public & Private Key Pair",
              explanation:
                "Asymmetric cryptography uses a mathematically linked pair: anyone can encrypt with PulseHealth's Public Key, but ONLY PulseHealth's Private Key can decrypt it—solving the key-sharing problem over untrusted networks.",
              keyIdea: "Public keys can be broadcast openly; private keys never leave the owner's HSM.",
              whatChanged: [
                "Client encrypts small secret using PulseHealth's public key",
                "Only server holding the private key can recover it",
              ],
              notice: "Elliptic Curve (X25519 / Ed25519) gives the same 128-bit security as 3072-bit RSA with 10x smaller keys.",
              code: `# Asymmetric key pair: X25519 / RSA
# Anyone encrypts with server_pub -> ONLY server_priv decrypts
wrapped_key = rsa_oaep_encrypt(server_public_key, session_key)`,
              activeLines: [2, 3],
              packet: "Public Key Wrap",
              telemetry: [
                tm("Key Sharing", "Solved!", "ok"),
                tm("Curve", "X25519 / ECC", "ok"),
                tm("Payload Size", "Keys Only", "ok"),
              ],
              stages: [
                st("pub", "Public Key", "Shared Openly", "done"),
                st("enc", "Key Exchange", "Wrap 256b Key", "active", "Asymmetric"),
                st("prv", "Private Key", "HSM Decrypt", "done"),
              ],
              inspect: [
                kv("key_type", "Public + Private", true),
                kv("curve", "X25519"),
                kv("private_key", "Never Shared"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Hybrid Encryption: Best of Both Worlds (Used by HTTPS)",
              explanation:
                "Real systems never encrypt large files with RSA/ECC directly. Instead, ShopFast uses Asymmetric crypto (ECDHE) to negotiate a fresh symmetric AES-256 session key, then encrypts all traffic with fast AES-GCM.",
              keyIdea: "Asymmetric handles trust & key exchange; Symmetric handles high-speed bulk data.",
              whatChanged: [
                "ECDHE handshake establishes ephemeral 256-bit session key",
                "Bulk HTTPS stream switches to AES-256-GCM with Forward Secrecy",
              ],
              notice: "Ephemeral ECDHE gives Perfect Forward Secrecy: stealing the server's private key later still cannot decrypt past traffic!",
              code: `# Hybrid flow (TLS 1.3):
# 1. ECDHE (Asymmetric) -> agree on ephemeral session_key
# 2. AES-256-GCM (Symmetric) -> encrypt all HTTP payloads fast`,
              activeLines: [2, 3],
              packet: "Hybrid TLS 1.3",
              telemetry: [
                tm("Handshake", "ECDHE", "ok"),
                tm("Bulk Stream", "AES-256-GCM", "ok"),
                tm("Forward Sec", "Guaranteed", "ok"),
              ],
              stages: [
                st("dh", "ECDHE Exchange", "Ephemeral Key", "done"),
                st("sk", "Session Key", "256-bit Fresh", "active", "Forward Sec"),
                st("st", "AES-GCM Flow", "Fast HTTPS", "done"),
              ],
              inspect: [
                kv("pattern", "Hybrid Crypto", true),
                kv("forward_secrecy", "Enabled"),
                kv("bulk_cipher", "AES-256-GCM"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Nonce Reuse in AES-GCM Breaks Everything",
              explanation:
                "Reusing the same 96-bit nonce with the same AES-GCM key leaks the XOR of both plaintexts AND lets an attacker forge valid authentication tags! Always generate fresh random nonces or rotate keys.",
              keyIdea: "Never reuse a (Key, Nonce) pair in AES-GCM—and never roll your own crypto primitives.",
              whatChanged: [
                "Replaced hardcoded IV `b'0'*12` with `os.urandom(12)` + key rotation",
                "Security audit passes with zero nonce collision risk",
              ],
              notice: "Use high-level vetted libraries (AWS KMS, libsodium, Tink) rather than wiring raw block ciphers by hand.",
              code: `# CRITICAL: generate a brand-new 96-bit random nonce every time!
nonce = secrets.token_bytes(12)
# Rotate symmetric key well before 2^32 encryptions`,
              activeLines: [2, 3],
              packet: "Nonce Safety",
              telemetry: [
                tm("Nonce Reuse", "0", "ok"),
                tm("Library", "Vetted AEAD", "ok"),
                tm("Key Rotate", "Auto", "ok"),
              ],
              stages: [
                st("bad", "Fixed Nonce", "Key Broken!", "error", "Fatal Flaw"),
                st("rnd", "CSPRNG 96b", "Unique Nonce", "active", "Safe"),
                st("ok", "Encrypted", "Audit Passed", "done"),
              ],
              inspect: [
                kv("nonce_source", "CSPRNG 96-bit", true),
                kv("ecb_mode", "Banned"),
                kv("custom_crypto", "Never"),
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
pw = b"ShopFast#2026"
salt = os.urandom(16)
dk = hashlib.scrypt(pw, salt=salt, n=16384, r=8, p=1, dklen=32)
verify = hashlib.scrypt(pw, salt=salt, n=16384, r=8, p=1, dklen=32)
print("Salt hex:", salt.hex()[:16], "Match:", hmac.compare_digest(dk, verify))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Cryptographic Hashing: One-Way Fingerprint",
              explanation:
                "A hash function like SHA-256 maps any input to a fixed 256-bit digest. Changing even 1 bit of a StreamOps release binary completely scrambles the hash (Avalanche Effect)—and you cannot reverse it.",
              keyIdea: "Hashing is one-way (for integrity & verification); Encryption is two-way (reversible with a key).",
              whatChanged: [
                "Release artifact hashed with SHA-256 before CDN publish",
                "1-byte tamper changes 50% of output bits immediately",
              ],
              notice: "MD5 and SHA-1 are cryptographically broken for collisions—always use SHA-256 or SHA-3.",
              code: `# Integrity check: 1-bit change -> completely different SHA-256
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
                kv("compare", "Constant-Time"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Password Storage: Unique Salt + Slow KDF (Argon2id)",
              explanation:
                "Storing raw `SHA-256(password)` is dangerously fast: a GPU cracks billions of passwords per second, and identical passwords share identical hashes! ShopFast hashes passwords with a unique 128-bit random Salt + memory-hard Argon2id.",
              keyIdea: "Salts defeat rainbow tables; memory-hard KDFs (Argon2id / bcrypt) defeat GPU brute-force.",
              whatChanged: [
                "Two users with same password get completely different salted hashes",
                "Argon2id takes ~100ms + 64MB RAM, neutralizing GPU cracking rigs",
              ],
              notice: "Never reuse one global salt—generate a fresh cryptographically random salt per user!",
              code: `# Password storage: unique salt + Argon2id (NEVER plain SHA-256!)
# Stored format: $argon2id$v=19$m=65536,t=3,p=1$<unique_salt>$<hash>
ph = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=1)
stored_hash = ph.hash(user_password)`,
              activeLines: [3, 4],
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
                kv("rainbow_table", "Useless"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Digital Signatures Prove Authenticity & Non-Repudiation",
              explanation:
                "When FinPay sends a webhook or signs a software release, it hashes the payload and signs the hash with its Private Key (Ed25519). Any recipient verifies the signature using FinPay's Public Key.",
              keyIdea: "Encrypt with Public Key (secrecy); Sign with Private Key (proof of sender + integrity).",
              whatChanged: [
                "FinPay signs webhook digest with Ed25519 private key",
                "Merchant verifies signature with FinPay public key before crediting",
              ],
              notice: "Digital signatures provide non-repudiation: only the holder of the private key could have produced it.",
              code: `# Sign hash with private key; anyone verifies with public key
signature = finpay_priv_key.sign(payload_bytes)
# Receiver side:
finpay_pub_key.verify(signature, payload_bytes) # Raises if tampered!`,
              activeLines: [2, 4],
              packet: "Ed25519 Sign",
              telemetry: [
                tm("Signer", "Verified", "ok"),
                tm("Tampered", "Rejected", "ok"),
                tm("Algo", "Ed25519", "ok"),
              ],
              stages: [
                st("msg", "Webhook Msg", "SHA-256 Hash", "done"),
                st("sgn", "Private Sign", "Ed25519 Sig", "active", "Authentic"),
                st("vrf", "Public Verify", "Sender Proven", "done"),
              ],
              inspect: [
                kv("sign_key", "Private Key", true),
                kv("verify_key", "Public Key", true),
                kv("non_repudiation", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Timing Attacks on Signature / HMAC Comparisons",
              explanation:
                "Comparing two hex tokens with `==` exits on the VERY FIRST mismatched byte. Attackers measure microsecond response times to guess a valid HMAC byte-by-byte! Always use `hmac.compare_digest()`.",
              keyIdea: "Always compare hashes, HMACs, and API keys using constant-time comparison.",
              whatChanged: [
                "Replaced `sig == expected` with `hmac.compare_digest(sig, expected)`",
                "Response timing stays identical regardless of prefix matches",
              ],
              notice: "Also verify webhook timestamps (within 5 minutes) to block replay attacks of valid signed payloads!",
              code: `# BAD: short-circuits on 1st wrong char (timing leak!)
# if header_sig == expected_sig:
# GOOD: constant-time comparison
if not hmac.compare_digest(header_sig, expected_sig):
    raise HTTPException(status_code=401)`,
              activeLines: [4, 5],
              packet: "Const-Time Cmp",
              telemetry: [
                tm("Timing Leak", "0 ns", "ok"),
                tm("Replay Guard", "5m Window", "ok"),
                tm("Check", "compare_digest", "ok"),
              ],
              stages: [
                st("bad", "Raw == Check", "Leaks Bytes!", "error", "Timing Attack"),
                st("ct", "Const-Time", "Full Bit Scan", "active", "Constant ns"),
                st("ok", "Verified", "Safe Auth", "done"),
              ],
              inspect: [
                kv("comparison", "compare_digest", true),
                kv("timing_side_ch", "Eliminated"),
                kv("replay_ttl", "300s"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-03-pki-tls-handshake",
          1,
          "PKI, TLS Handshake & Certificates",
          "yaml",
          `cert_chain = [
    {"role": "Leaf", "cn": "api.shopfast.io", "issuer": "RoleLoop-Int-CA", "days_left": 45},
    {"role": "Intermediate", "cn": "RoleLoop-Int-CA", "issuer": "Trusted-Root-CA", "days_left": 900},
    {"role": "Root", "cn": "Trusted-Root-CA", "issuer": "Trusted-Root-CA", "days_left": 3200},
]
valid = all(c["days_left"] > 0 for c in cert_chain)
print("Chain verified:", valid, "->", " -> ".join(c["cn"] for c in cert_chain))`,
          [
            {
              tag: "CONCEPT",
              title: "1. PKI & Chain of Trust: How Browsers Trust a Domain",
              explanation:
                "How does your browser know `api.shopfast.io`'s public key really belongs to ShopFast and not an attacker on hotel Wi-Fi? A trusted Certificate Authority (CA) digitally signs ShopFast's leaf certificate, chaining up to a Root CA pre-installed in your OS.",
              keyIdea: "PKI binds a domain name to a public key using signed X.509 certificate chains.",
              whatChanged: [
                "Browser verifies Leaf -> Intermediate -> Root CA signatures",
                "Checks SAN hostname matches `api.shopfast.io` and not expired",
              ],
              notice: "Modern browsers check Subject Alternative Name (SAN), not just the legacy Common Name (CN).",
              code: `# X.509 Certificate Chain Validation
Leaf:         SAN=api.shopfast.io  (signed by Intermediate)
Intermediate: RoleLoop-Int-CA      (signed by Root)
Root:         OS Trust Store       (self-signed anchor)`,
              activeLines: [2, 3, 4],
              packet: "X.509 Chain",
              telemetry: [
                tm("Chain", "3-Tier Valid", "ok"),
                tm("SAN Match", "Exact", "ok"),
                tm("MITM", "Blocked", "ok"),
              ],
              stages: [
                st("lf", "Leaf Cert", "api.shopfast.io", "done"),
                st("in", "Intermediate", "Signed Leaf", "active", "Verified"),
                st("rt", "Root Store", "OS Trusted", "done"),
              ],
              inspect: [
                kv("san_host", "api.shopfast.io", true),
                kv("chain_valid", "True"),
                kv("trust_anchor", "OS Root"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. TLS 1.3 Handshake: Encrypted in 1 Round-Trip (1-RTT)",
              explanation:
                "TLS 1.3 cut the handshake from 2 round-trips down to 1: the browser sends ClientHello + key share immediately; the server replies with ServerHello + Certificate + Finished, and encrypted HTTP flows right away.",
              keyIdea: "TLS 1.3 removes weak legacy ciphers and achieves encrypted traffic in a single round-trip.",
              whatChanged: [
                "ClientHello sends X25519 key share on packet #1",
                "ServerHello returns key share + signed cert -> AES-GCM active",
              ],
              notice: "Disable TLS 1.0 and TLS 1.1 on all load balancers—require TLS 1.2+ (preferring TLS 1.3).",
              code: `# TLS 1.3 1-RTT Handshake
Client -> Server: ClientHello + X25519 KeyShare
Server -> Client: ServerHello + KeyShare + Cert + Verify + Finished
Client -> Server: Finished + Encrypted HTTP GET /checkout`,
              activeLines: [2, 3, 4],
              packet: "TLS 1.3 1-RTT",
              telemetry: [
                tm("Handshake", "1-RTT Fast", "ok"),
                tm("TLS Version", "1.3", "ok"),
                tm("Forward Sec", "Mandatory", "ok"),
              ],
              stages: [
                st("ch", "ClientHello", "X25519 Share", "done"),
                st("sh", "ServerHello", "Cert + Verify", "active", "1-RTT"),
                st("ht", "HTTPS Data", "AES-256-GCM", "done"),
              ],
              inspect: [
                kv("tls_version", "1.3", true),
                kv("rtt_count", "1"),
                kv("cipher_suite", "TLS_AES_256_GCM"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Mutual TLS (mTLS) & Automated ACME Renewal",
              explanation:
                "In standard HTTPS, only the server proves its identity. Between FinPay internal microservices, Mutual TLS (mTLS) requires BOTH client and server to present valid short-lived certs—and cert-manager auto-renews via ACME before expiry.",
              keyIdea: "mTLS authenticates both ends of every service-to-service call; automation kills cert-expiry outages.",
              whatChanged: [
                "Both `checkout-svc` and `ledger-svc` verify each other's X.509 certs",
                "ACME / cert-manager auto-rotates certs 30 days before expiry",
              ],
              notice: "Enable HSTS (`Strict-Transport-Security`) so browsers never downgrade users to plain HTTP.",
              code: `# Automated cert-manager renewal (zero expired-cert outages!)
renewBefore: 720h # Auto-renew 30 days early
issuerRef: { name: letsencrypt-prod, kind: ClusterIssuer }
# HTTP Header: Strict-Transport-Security: max-age=31536000; includeSubDomains`,
              activeLines: [2, 3, 4],
              packet: "mTLS + ACME",
              telemetry: [
                tm("Auth Mode", "Mutual mTLS", "ok"),
                tm("Renewal", "Auto 30d Pre", "ok"),
                tm("HSTS", "Enforced", "ok"),
              ],
              stages: [
                st("c1", "Checkout Cert", "Client X.509", "done"),
                st("mt", "mTLS Verify", "2-Way Proof", "active", "Both Sides"),
                st("s2", "Ledger Cert", "Auto-Renewed", "done"),
              ],
              inspect: [
                kv("mtls", "Enabled", true),
                kv("auto_renew", "30d before exp"),
                kv("hsts", "1 year"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Expired Certs & SSL Verification Disabled in Code",
              explanation:
                "Two classic production disasters: forgetting to renew a manual TLS cert (taking down the entire API at midnight) and leaving `verify=False` in Python HTTP clients (disabling all TLS protection!).",
              keyIdea: "Automate 100% of certificate renewals, alert at 14 days remaining, and ban `verify=False` in CI lint.",
              whatChanged: [
                "CI Semgrep rule blocks `verify=False` and `NODE_TLS_REJECT_UNAUTHORIZED=0`",
                "Expiry monitor pages if any cert drops below 14 days TTL",
              ],
              notice: "Also monitor Certificate Transparency (CT) logs to spot unauthorized certs issued for your domain.",
              code: `# BANNED in CI: requests.get(url, verify=False)
# SAFE: strict TLS verification + CA bundle
resp = requests.get("https://api.finpay.io/v1/pay", verify=True, timeout=5)`,
              activeLines: [3],
              packet: "Strict TLS Check",
              telemetry: [
                tm("verify=False", "0 in Repo", "ok"),
                tm("Expiry Alert", "14d Guard", "ok"),
                tm("CT Monitor", "Active", "ok"),
              ],
              stages: [
                st("bad", "verify=False", "MITM Wide Open", "error", "Critical"),
                st("ci", "CI SAST Gate", "Blocks Bypass", "active", "Enforced"),
                st("ok", "Strict TLS", "Verified Only", "done"),
              ],
              inspect: [
                kv("tls_verify", "Strict True", true),
                kv("expiry_alarm", "14 days"),
                kv("ct_logs", "Monitored"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-04-e2ee-key-management",
          1,
          "End-to-End Encryption & Key Management",
          "python",
          `import hashlib
# Simplified E2EE check: relay server only ever sees opaque ciphertext
def relay_server_inspect(envelope):
    return {"sees_plaintext": "diagnosis" in envelope["ciphertext"], "bytes": len(envelope["ciphertext"])}

envelope = {"from": "dr_patel", "to": "patient_9", "ciphertext": "9f3a81c0e4b2..."}
print("PulseHealth relay sees:", relay_server_inspect(envelope))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Transport Encryption (TLS) vs True End-to-End (E2EE)",
              explanation:
                "With standard HTTPS, traffic is encrypted in transit, decrypted at the server load balancer, and readable by backend servers. With E2EE (PulseHealth doctor-patient chat), only the sender and recipient devices hold decryption keys—even PulseHealth servers see opaque ciphertext.",
              keyIdea: "In E2EE, the cloud server is an untrusted relay that can never read message contents.",
              whatChanged: [
                "Sender device encrypts message using recipient's public key",
                "PulseHealth cloud relays ciphertext without holding any decryption key",
              ],
              notice: "E2EE protects content confidentiality, though metadata (who messaged whom and when) still needs care.",
              code: `# Client-side E2EE: server never sees plaintext
cipher = encrypt_for_device(recipient_pub_key, "Lab result: normal")
api.post("/messages", {"to": "patient_9", "blob": cipher})`,
              activeLines: [2, 3],
              packet: "E2EE Opaque Blob",
              telemetry: [
                tm("Server Access", "Zero Plaintext", "ok"),
                tm("Breach Impact", "Ciphertext Only", "ok"),
                tm("Keys Held On", "User Devices", "ok"),
              ],
              stages: [
                st("dr", "Doctor App", "Encrypt Local", "done"),
                st("srv", "Cloud Relay", "Blind Storage", "active", "Zero Access"),
                st("pt", "Patient App", "Decrypt Local", "done"),
              ],
              inspect: [
                kv("server_readable", "False", true),
                kv("key_holder", "End Devices"),
                kv("model", "Zero-Knowledge"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Key Hierarchy & KMS Lifecycle (Generate -> Rotate -> Destroy)",
              explanation:
                "For server-side encrypted data at rest (FinPay backups & databases), organize keys in a 3-tier hierarchy: HSM Root Key -> Tenant Key Encryption Key (KEK) -> Per-Object Data Key (DEK), with automatic annual rotation.",
              keyIdea: "Key hierarchy limits blast radius and lets you rotate root KEKs without re-encrypting petabytes.",
              whatChanged: [
                "HSM Root protects Tenant KEK; KEK wraps per-file DEKs",
                "Cryptographic shredding deletes a tenant's KEK to erase all backups instantly",
              ],
              notice: "Per-tenant KEKs make GDPR 'Right to be Forgotten' instant via crypto-shredding!",
              code: `# 3-Tier KMS Hierarchy
HSM_Master_Key -> wraps -> Tenant_KEK (1 per customer)
Tenant_KEK     -> wraps -> Object_DEK (1 per file, AES-256-GCM)`,
              activeLines: [2, 3],
              packet: "KMS Key Tree",
              telemetry: [
                tm("Root Store", "FIPS HSM", "ok"),
                tm("Tenant Iso", "Per-Tenant KEK", "ok"),
                tm("Crypto Shred", "Instant", "ok"),
              ],
              stages: [
                st("hsm", "HSM Root", "Hardware Locked", "done"),
                st("kek", "Tenant KEK", "Annual Rotate", "active", "Scoped"),
                st("dek", "Object DEK", "Per-File AES", "done"),
              ],
              inspect: [
                kv("tiers", "HSM -> KEK -> DEK", true),
                kv("gdpr_erase", "Crypto-Shred"),
                kv("rotation", "Annual Auto"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Separation of Duties: DBAs Cannot Decrypt KMS Keys",
              explanation:
                "If the same admin role controls BOTH the encrypted database AND the KMS decrypt permission, encryption at rest doesn't stop an insider or compromised DBA credential. Separate Storage Admin from KMS Key Admin!",
              keyIdea: "Encryption only protects against theft if key access is separated from data storage access.",
              whatChanged: [
                "DBA role can manage backups/indexes but has `kms:Decrypt` Denied",
                "Only the attested `finpay-ledger` workload role can call `kms:Decrypt`",
              ],
              notice: "Audit every `kms:Decrypt` call in SIEM—sudden bulk decrypt spikes are an early exfiltration signal.",
              code: `# Separation of Duties in KMS Key Policy
dba_role:     { db: "Allow", kms_decrypt: "Deny" }
app_workload: { db: "Read",  kms_decrypt: "Allow (via condition)" }`,
              activeLines: [2, 3],
              packet: "Duty Separation",
              telemetry: [
                tm("DBA Decrypt", "Denied", "ok"),
                tm("App Decrypt", "Scoped + Logged", "ok"),
                tm("Insider Risk", "Minimized", "ok"),
              ],
              stages: [
                st("dba", "DBA Role", "Manage DB Only", "done", "No KMS Key"),
                st("kms", "KMS Policy", "Enforce Split", "active", "Audited"),
                st("app", "App Role", "Scoped Decrypt", "done"),
              ],
              inspect: [
                kv("dba_kms_access", "DENY", true),
                kv("audit_trail", "SIEM Stream"),
                kv("principle", "Split Duties"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Key Loss Without Recovery Escrow",
              explanation:
                "Accidentally deleting a KMS Customer Managed Key (CMK) permanently turns terabytes of PulseHealth records into unreadable random noise! Enforce a 30-day pending deletion window and multi-party approval.",
              keyIdea: "Enable 30-day deletion waiting periods and dual-control approval on all master KMS keys.",
              whatChanged: [
                "Enabled 30-day mandatory deletion cooldown + P1 alert on key schedule-delete",
                "Multi-region key replica ensures DR region can decrypt backups",
              ],
              notice: "Always test restoring an encrypted backup in your DR region to verify KMS key availability.",
              code: `kms_key_policy:
  pending_window_in_days: 30 # Cannot destroy key instantly!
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
                kv("multi_region", "True"),
                kv("approval", "Dual Control"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 2,
      title: "Identity, SSO & Zero Trust",
      lessons: [
        makeCyberLesson(
          "cy-05-zero-trust-pep-pdp",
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
              title: "1. Why Castle-and-Moat VPNs Fail Modern Breaches",
              explanation:
                "In legacy perimeter security, once an attacker phishes ONE ShopFast employee VPN password, they land inside the flat corporate LAN and move laterally to databases unchallenged.",
              keyIdea: "Zero Trust assumes the network is already breached: 'Never trust, always verify' every request.",
              whatChanged: [
                "Removed flat VPN trust based purely on corporate IP address",
                "Every app request now requires identity + device health + context",
              ],
              notice: "Zero Trust is an architecture (NIST SP 800-207), not a single product you buy off a shelf.",
              code: `# Legacy Castle-and-Moat (BROKEN):
# if src_ip in CORP_VPN_CIDR: allow_all()
# Zero Trust:
# verify(user_mfa, device_posture, resource_scope, risk_score)`,
              activeLines: [4],
              packet: "Never Trust",
              telemetry: [
                tm("IP Trust", "Removed", "ok"),
                tm("Lateral Move", "Blocked", "ok"),
                tm("Standard", "NIST 800-207", "ok"),
              ],
              stages: [
                st("vpn", "Flat VPN", "1 Phish = Full", "error", "Legacy Risk"),
                st("zt", "Zero Trust", "Verify Per-Req", "active", "Micro-Check"),
                st("app", "FinPay Apps", "Isolated Apps", "done"),
              ],
              inspect: [
                kv("trust_by_ip", "Disabled", true),
                kv("verify_scope", "Every Request"),
                kv("framework", "NIST 800-207"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Policy Enforcement Point (PEP) & Policy Decision Point (PDP)",
              explanation:
                "Every request hits an Identity-Aware Proxy (PEP), which pauses the connection and asks the Policy Engine (PDP): 'Is this user's FIDO2 MFA valid, is their laptop disk encrypted, and are they allowed to hit `prod/ledger`?'",
              keyIdea: "PEP enforces the gate in the data plane; PDP computes the allow/deny decision in the control plane.",
              whatChanged: [
                "PEP intercepts request and forwards identity + device claims to PDP",
                "PDP evaluates continuous risk signals and returns 15-min grant",
              ],
              notice: "Keeping PEP fast and stateless while caching PDP policy bundles keeps added latency under 5ms.",
              code: `// PEP -> PDP evaluation flow
const decision = await pdp.evaluate({
  subject: jwt.sub,
  device: mtlsCert.devicePosture,
  action: "GET",
  resource: "finpay/prod/settlements",
});`,
              activeLines: [2, 3, 4],
              packet: "PEP -> PDP Gate",
              telemetry: [
                tm("PEP Latency", "3.4 ms", "ok"),
                tm("Device Check", "Managed OK", "ok"),
                tm("Grant TTL", "15 min", "ok"),
              ],
              stages: [
                st("usr", "SRE + Laptop", "FIDO2 + Cert", "done"),
                st("pep", "PEP Proxy", "Intercepts Req", "active", "Enforcer"),
                st("pdp", "PDP Engine", "Policy + Risk", "active", "Decision"),
                st("res", "Prod API", "Scoped Allow", "done"),
              ],
              inspect: [
                kv("pep", "Identity Proxy", true),
                kv("pdp", "Policy Engine", true),
                kv("decision", "ALLOW 15m"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Micro-Segmentation Stops East-West Lateral Movement",
              explanation:
                "Inside StreamOps' Kubernetes cluster, Zero Trust network policies + mTLS ensure the `marketing-blog` Pod can NEVER open a TCP socket to the `finpay-db` Pod—even inside the same VPC.",
              keyIdea: "Micro-segmentation enforces default-deny between internal services, shrinking blast radius to 1 service.",
              whatChanged: [
                "Default-deny NetworkPolicy applied across all prod namespaces",
                "Explicit allowlist permits ONLY `checkout-svc` -> `ledger-svc:8443`",
              ],
              notice: "Start micro-segmentation in audit/log-only mode first so you don't accidentally break hidden dependencies.",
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
                tm("Allowed", "checkout Only", "ok"),
                tm("Blast Radius", "1 Service", "ok"),
              ],
              stages: [
                st("blg", "Blog Pod", "Compromised", "error", "Blocked"),
                st("np", "NetPolicy", "Default Deny", "active", "mTLS + L4"),
                st("ldg", "Ledger Pod", "100% Untouched", "done"),
              ],
              inspect: [
                kv("east_west", "Default Deny", true),
                kv("allowed_caller", "checkout-svc"),
                kv("lateral_move", "Blocked"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Bypassable Backdoors & Stale Session Tokens",
              explanation:
                "Zero Trust collapses if one legacy SSH bastion or direct public DB IP bypasses the PEP, OR if a 30-day session cookie stays valid after an employee's laptop is stolen!",
              keyIdea: "Eliminate direct bypass paths and enforce continuous session revocation (CAEP / short TTLs).",
              whatChanged: [
                "Closed direct public SSH ports; all admin access routes through PEP",
                "Device posture drop immediately revokes active sessions within 60s",
              ],
              notice: "Prefer phishing-resistant MFA (Passkeys / FIDO2 hardware keys) over SMS or push-bombable approvals.",
              code: `# Continuous evaluation: revoke session if posture drops
on_device_posture_change(device_id, status="unhealthy"):
    idp.revoke_active_sessions(device_id)
    pep.invalidate_token_cache(device_id)`,
              activeLines: [2, 3, 4],
              packet: "Session Revoke",
              telemetry: [
                tm("Backdoors", "0 Open", "ok"),
                tm("Revoke Time", "< 60 sec", "ok"),
                tm("MFA Type", "FIDO2 Passkey", "ok"),
              ],
              stages: [
                st("st", "Stolen Laptop", "Posture Fails", "error", "Flagged"),
                st("rv", "Auto Revoke", "Kill Sessions", "active", "< 60s"),
                st("ok", "Access Cut", "Zero Exposure", "done"),
              ],
              inspect: [
                kv("mfa_tier", "Phishing-Resistant", true),
                kv("revoke_sla", "60s"),
                kv("direct_ssh", "Closed"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-06-enterprise-sso-saml-oidc",
          2,
          "Enterprise SSO (SAML & OIDC Flows)",
          "javascript",
          `// Verify OIDC PKCE S256 code_challenge matches code_verifier
const verifier = "roleloop_pkce_verifier_98123";
const expectedChallenge = "sha256:" + verifier.length + ":" + verifier.slice(0, 8);
function verifyPkce(sentVerifier, storedChallenge) {
  return ("sha256:" + sentVerifier.length + ":" + sentVerifier.slice(0, 8)) === storedChallenge;
}
console.log("Valid PKCE:", verifyPkce(verifier, expectedChallenge));
console.log("Stolen code w/o verifier:", verifyPkce("wrong_verifier", expectedChallenge));`,
          [
            {
              tag: "CONCEPT",
              title: "1. Single Sign-On (SSO): One IdP Controls All App Access",
              explanation:
                "Instead of employees juggling 40 separate passwords across ShopFast admin, Jira, and AWS, Enterprise SSO delegates login to one central Identity Provider (IdP). Offboarding takes 1 click instead of 40 tickets.",
              keyIdea: "SSO centralizes MFA policy, audit logs, and instant offboarding in one Identity Provider.",
              whatChanged: [
                "Apps no longer store or verify employee passwords locally",
                "Disabling one IdP account revokes access across all 40 SaaS apps",
              ],
              notice: "Pair SSO with SCIM provisioning so group/role changes sync automatically without manual invites.",
              code: `// Service Provider (ShopFast Admin) delegates auth to central IdP
User -> ShopFast Admin -> Redirect to IdP (Passkey MFA) -> Signed Token -> Logged In`,
              activeLines: [2],
              packet: "Central IdP SSO",
              telemetry: [
                tm("Passwords", "1 Central", "ok"),
                tm("Offboard", "1 Click", "ok"),
                tm("MFA Policy", "Uniform", "ok"),
              ],
              stages: [
                st("usr", "Employee", "1 Passkey Login", "done"),
                st("idp", "Central IdP", "MFA + Groups", "active", "Trusted"),
                st("app", "40 SaaS Apps", "Signed Tokens", "done"),
              ],
              inspect: [
                kv("idp_role", "Central Auth", true),
                kv("scim_sync", "Enabled"),
                kv("local_pws", "0"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. OIDC Authorization Code + PKCE Flow (Modern Standard)",
              explanation:
                "OpenID Connect (OIDC) layers identity (JSON `id_token` JWT) on top of OAuth 2.0. The browser sends a hashed `code_challenge` (PKCE), gets a one-time `auth_code`, and exchanges it on the back-channel with `code_verifier` for signed tokens.",
              keyIdea: "Always use Authorization Code + PKCE—never the deprecated Implicit flow that exposes tokens in URLs.",
              whatChanged: [
                "One-time `auth_code` exchanged server-to-server with PKCE proof",
                "Signed RS256 `id_token` verified against IdP JWKS public keys",
              ],
              notice: "Verify `iss`, `aud`, `exp`, and `nonce` on EVERY `id_token`—never blindly base64-decode a JWT!",
              code: `// Back-channel token exchange with PKCE proof
const tokens = await fetch("https://idp.roleloop.io/oauth/token", {
  method: "POST",
  body: { grant_type: "authorization_code", code, code_verifier },
});
const claims = verifyJwt(tokens.id_token, idpJwks, { aud: "shopfast-web" });`,
              activeLines: [4, 6],
              packet: "OIDC + PKCE",
              telemetry: [
                tm("Flow", "AuthCode+PKCE", "ok"),
                tm("Token Format", "JSON JWT", "ok"),
                tm("URL Leak", "Prevented", "ok"),
              ],
              stages: [
                st("pk", "PKCE Hash", "code_challenge", "done"),
                st("cd", "1-Time Code", "Back-Channel", "active", "PKCE Verify"),
                st("jt", "Signed JWT", "JWKS Checked", "done"),
              ],
              inspect: [
                kv("protocol", "OIDC + PKCE", true),
                kv("jwt_alg", "RS256"),
                kv("checks", "iss, aud, exp"),
              ],
            },
            {
              tag: "STATE",
              title: "3. SAML 2.0 XML Assertions for Enterprise B2B Customers",
              explanation:
                "Large hospitals onboarding to PulseHealth often require SAML 2.0. The IdP posts a digitally signed XML Assertion containing the user's email and role attributes to PulseHealth's Assertion Consumer Service (ACS) URL.",
              keyIdea: "OIDC is cleaner for modern web/mobile APIs; SAML 2.0 remains the standard for enterprise B2B SSO.",
              whatChanged: [
                "Hospital IdP signs XML SAMLResponse with X.509 certificate",
                "PulseHealth ACS validates signature, audience, and timestamp",
              ],
              notice: "Always prefer SP-Initiated SAML over IdP-Initiated SAML to reduce CSRF login-injection risks.",
              code: `<!-- SAML 2.0 Signed Assertion to PulseHealth ACS -->
<saml:Assertion ID="_9a8b" IssueInstant="2026-05-01T10:00Z">
  <ds:Signature>...X.509 RSA-SHA256...</ds:Signature>
  <saml:Attribute Name="role"><saml:AttributeValue>clinician</saml:AttributeValue></saml:Attribute>
</saml:Assertion>`,
              activeLines: [2, 3, 4],
              packet: "SAML 2.0 XML",
              telemetry: [
                tm("Format", "Signed XML", "ok"),
                tm("Enterprise", "B2B Standard", "ok"),
                tm("Flow", "SP-Initiated", "ok"),
              ],
              stages: [
                st("sp", "PulseHealth", "SAML AuthnReq", "done"),
                st("idp", "Hospital IdP", "Sign XML Assert", "active", "X.509 Sig"),
                st("acs", "ACS Endpoint", "Role Mapped", "done"),
              ],
              inspect: [
                kv("protocol", "SAML 2.0", true),
                kv("role_claim", "clinician"),
                kv("initiated", "SP-Initiated"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Open Redirects & Missing state/nonce Checks",
              explanation:
                "Allowing arbitrary `redirect_uri` values lets attackers steal OAuth authorization codes by redirecting users to `evil.com`! And omitting `state` enables login CSRF attacks.",
              keyIdea: "Strictly exact-match `redirect_uri` allowlists and validate cryptographic `state` & `nonce`.",
              whatChanged: [
                "IdP configured with exact-match `redirect_uri` (no wildcards)",
                "Server validates random per-session `state` cookie on callback",
              ],
              notice: "Never accept `alg: 'none'` in JWT verification libraries—always pin allowed algorithms explicitly.",
              code: `// Exact redirect_uri match + state CSRF guard
if (req.query.state !== session.oauthState) {
  throw new Error("CSRF state mismatch!");
}`,
              activeLines: [2, 3],
              packet: "OAuth CSRF Guard",
              telemetry: [
                tm("Redirect URI", "Exact Match", "ok"),
                tm("CSRF state", "Verified", "ok"),
                tm("alg=none", "Rejected", "ok"),
              ],
              stages: [
                st("bad", "Wildcard URI", "Steals Code!", "error", "High Risk"),
                st("chk", "Exact + State", "Strict Match", "active", "Protected"),
                st("ok", "Clean Login", "HttpOnly Cookie", "done"),
              ],
              inspect: [
                kv("redirect_match", "Exact Only", true),
                kv("state_csrf", "Verified"),
                kv("cookie_flags", "HttpOnly, Secure"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-07-privileged-jit-access",
          2,
          "Privileged & Just-in-Time Access",
          "yaml",
          `request = {"engineer": "maya", "role": "prod-db-ro", "ticket": "INC-402", "ttl_min": 60, "approver": "priya"}
def approve_jit(req):
    if req["engineer"] == req["approver"]:
        return "DENY: self-approval forbidden"
    if req["ttl_min"] > 120:
        return "DENY: TTL exceeds 2h max"
    return f"GRANTED {req['role']} to {req['engineer']} for {req['ttl_min']}m (auto-revoke)"

print(approve_jit(request))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Zero Standing Privileges (ZSP) Eliminates Permanent Admins",
              explanation:
                "If 25 FinPay engineers hold permanent 24/7 `prod-admin` access, any single phished laptop immediately becomes a full production breach. Zero Standing Privileges keeps everyday accounts read-only until an incident requires elevation.",
              keyIdea: "Nobody needs permanent production write access on a normal Tuesday morning.",
              whatChanged: [
                "Removed permanent `AdministratorAccess` from all 25 human accounts",
                "Everyday work runs with low-privilege read-only + staging roles",
              ],
              notice: "Standing admin privileges are the #1 accelerator of ransomware and cloud account takeovers.",
              code: `# Everyday baseline: zero permanent prod write access
human_baseline_role: prod-observability-readonly
prod_write_standing_admins: 0`,
              activeLines: [2, 3],
              packet: "Zero Standing",
              telemetry: [
                tm("Standing Admin", "0 Humans", "ok"),
                tm("Phish Blast", "Read-Only", "ok"),
                tm("Compliance", "SOC 2 Ready", "ok"),
              ],
              stages: [
                st("bad", "25 Admins", "24/7 Attack Surf", "error", "Standing"),
                st("zsp", "Zero Standing", "Default ReadOnly", "active", "Locked Down"),
                st("ok", "Safe Baseline", "Low Blast Rad", "done"),
              ],
              inspect: [
                kv("standing_admins", "0", true),
                kv("baseline", "Read-Only"),
                kv("policy", "ZSP"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Just-in-Time (JIT) Elevation With Peer Approval & Auto-Expiry",
              explanation:
                "During incident `INC-402`, on-call engineer Maya requests `prod-db-ro` for 60 minutes via Slack/CLI. Peer Priya approves with 1 click, temporary credentials mint automatically, and access vanishes at minute 60.",
              keyIdea: "Tie every privileged session to a ticket, a peer approver, and a strict automatic TTL.",
              whatChanged: [
                "Ticket `INC-402` + peer approval mints 60-min scoped role",
                "Scheduler automatically revokes grant when timer hits 0",
              ],
              notice: "Keep approval fast (<2 min via Slack/PagerDuty) so engineers never try to work around JIT!",
              code: `jit_grant:
  requester: maya@finpay.io
  approver:  priya@finpay.io # Self-approval blocked!
  ticket:    INC-402
  role:      prod-db-readonly
  ttl:       60m             # Auto-revoked automatically`,
              activeLines: [3, 4, 6],
              packet: "60m JIT Grant",
              telemetry: [
                tm("Approval", "Peer Verified", "ok"),
                tm("Session TTL", "60 min", "ok"),
                tm("Auto-Revoke", "Guaranteed", "ok"),
              ],
              stages: [
                st("req", "Request JIT", "INC-402 · 60m", "done"),
                st("apr", "Peer Approve", "Priya 1-Click", "active", "2-Person"),
                st("tmp", "Scoped Role", "Auto-Expires", "done"),
              ],
              inspect: [
                kv("ticket_id", "INC-402", true),
                kv("ttl_min", "60"),
                kv("self_approve", "Blocked"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Session Recording & Audited Bastion Access (PAM)",
              explanation:
                "For rare production shell or SQL console sessions, Privileged Access Management (PAM) proxies the session with zero raw SSH keys and records every command/query to an immutable audit bucket.",
              keyIdea: "Replace shared SSH keys with audited, identity-linked proxy sessions.",
              whatChanged: [
                "Engineer connects via SSM/Teleport using short-lived OIDC cert",
                "Full command transcript streamed to WORM audit storage",
              ],
              notice: "Session logs make SOC 2 audits effortless—every prod change links directly to a human + ticket.",
              code: `# Audited proxy session (no raw SSH keys, no open port 22!)
$ roleloop-pam connect prod-ledger-db --ticket INC-402 --ttl 30m
[AUDIT] Recording session sess_991a -> s3://finpay-worm-audit/`,
              activeLines: [2, 3],
              packet: "Audited PAM",
              telemetry: [
                tm("Port 22 Open", "0", "ok"),
                tm("SSH Keys", "Eliminated", "ok"),
                tm("Audit Video", "WORM Logged", "ok"),
              ],
              stages: [
                st("eng", "Verified Eng", "Short OIDC Cert", "done"),
                st("pam", "PAM Proxy", "Record Commands", "active", "No Port 22"),
                st("aud", "WORM Audit", "SOC 2 Proof", "done"),
              ],
              inspect: [
                kv("session_id", "sess_991a", true),
                kv("ssh_port_22", "Closed"),
                kv("recorded", "100%"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Break-Glass Lockout During an IdP Outage",
              explanation:
                "If your SSO IdP goes down during a major FinPay outage, how do SREs log in to fix production? Maintain 2 offline hardware-MFA Break-Glass accounts stored in physical/vault escrow with instant P1 alerts whenever touched.",
              keyIdea: "Always keep 2 tested, hardware-MFA Break-Glass accounts independent of your primary SSO IdP.",
              whatChanged: [
                "2 Break-Glass accounts use dedicated FIDO2 keys outside main IdP",
                "Any Break-Glass login triggers immediate P1 alert to Security & CTO",
              ],
              notice: "Test Break-Glass credentials semi-annually so you don't discover an expired password during a real crisis.",
              code: `break_glass_policy:
  accounts: 2
  idp_dependency: none # Works even if SSO is down!
  mfa: hardware_fido2_vaulted
  alert_on_use: P1_immediate_security_page`,
              activeLines: [3, 4, 5],
              packet: "Break-Glass Safe",
              telemetry: [
                tm("SSO Outage", "Resilient", "ok"),
                tm("On-Use Alert", "P1 Instant", "ok"),
                tm("MFA", "Hardware Key", "ok"),
              ],
              stages: [
                st("out", "IdP Down", "SSO Blocked", "error", "Crisis"),
                st("bg", "Break-Glass", "Hardware FIDO2", "active", "P1 Alerted"),
                st("fix", "Prod Restored", "Audited Clean", "done"),
              ],
              inspect: [
                kv("idp_independent", "True", true),
                kv("alert_severity", "P1 Immediate"),
                kv("tested", "Semi-Annual"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-08-non-human-workload-identity",
          2,
          "Non-Human Workload Identity",
          "yaml",
          `spiffe_id = "spiffe://roleloop.internal/ns/prod/sa/shopfast-checkout"
allowed_callers = {"spiffe://roleloop.internal/ns/prod/sa/shopfast-checkout"}
def authorize_workload(peer_spiffe_id):
    return "ALLOW" if peer_spiffe_id in allowed_callers else "DENY"

print("Checkout pod:", authorize_workload(spiffe_id))
print("Rogue pod:", authorize_workload("spiffe://roleloop.internal/ns/dev/sa/debug"))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Machine Identities Outnumber Humans 20-to-1",
              explanation:
                "Every microservice, CI runner, cron job, and AI agent is a Non-Human Identity (NHI). Traditional long-lived API keys (`sk_live_...`) sit unrotated in `.env` files for years—making them the #1 target in cloud breaches.",
              keyIdea: "Treat machine & service identities with MORE rigor than human passwords—never issue forever-keys.",
              whatChanged: [
                "Inventoried 340 service accounts, CI tokens, and webhook keys",
                "Replaced static service keys with attested short-lived identities",
              ],
              notice: "Static service keys cannot use human MFA, so short lifetimes and strict scoping are mandatory.",
              code: `# Problem: static API keys live forever and leak in logs/repos
# Solution: Cryptographic Workload Identity (SPIFFE / OIDC)
identity: spiffe://roleloop.internal/ns/prod/sa/finpay-worker
ttl: 1h # Rotated automatically every 30 minutes`,
              activeLines: [3, 4],
              packet: "NHI Inventory",
              telemetry: [
                tm("Static Keys", "Eliminated", "ok"),
                tm("Cert TTL", "1 Hour", "ok"),
                tm("Auto-Rotate", "Every 30m", "ok"),
              ],
              stages: [
                st("bad", "Static .env", "Lives 3 Years!", "error", "Leak Risk"),
                st("nhi", "Workload ID", "1h Attested", "active", "Auto-Rotate"),
                st("ok", "Zero Secrets", "No Static Keys", "done"),
              ],
              inspect: [
                kv("nhi_ratio", "20:1 vs Humans", true),
                kv("static_secrets", "0"),
                kv("cert_ttl", "1 hour"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. SPIFFE / SPIRE Platform Attestation (Zero Secret Zero)",
              explanation:
                "How does a newly booted StreamOps Pod prove who it is without needing a bootstrap password ('Secret Zero')? The local SPIRE Agent inspects the Linux kernel & Kubernetes API, attests the Pod's namespace + ServiceAccount, and hands it a 1-hour X.509 SVID.",
              keyIdea: "Platform attestation proves workload identity from host/kernel metadata—no bootstrap secret needed.",
              whatChanged: [
                "SPIRE Agent verifies Pod UID, namespace, and image digest",
                "Issues signed X.509 SVID (`spiffe://.../sa/streamops-ingest`)",
              ],
              notice: "Because SVIDs rotate automatically in memory every 30 minutes, stolen certs expire almost immediately.",
              code: `# SPIFFE Verifiable Identity Document (SVID)
SAN URI: spiffe://roleloop.internal/ns/prod/sa/streamops-ingest
Valid:   1 hour (auto-rotated in memory via Unix domain socket)`,
              activeLines: [2, 3],
              packet: "SPIFFE SVID",
              telemetry: [
                tm("Secret Zero", "Solved!", "ok"),
                tm("Attestation", "K8s + Kernel", "ok"),
                tm("Rotation", "In-Memory", "ok"),
              ],
              stages: [
                st("pod", "New Pod Boot", "Zero Secrets", "done"),
                st("agt", "SPIRE Agent", "Attest Kernel", "active", "Mint SVID"),
                st("sv", "1h X.509 SVID", "mTLS Ready", "done"),
              ],
              inspect: [
                kv("spiffe_id", ".../sa/streamops-ingest", true),
                kv("bootstrap_pw", "None"),
                kv("storage", "RAM Only"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Federated OIDC Token Exchange Across Clouds & CI",
              explanation:
                "When ShopFast's GitHub Actions workflow deploys to cloud storage, it never stores cloud access keys. GitHub signs a 5-minute OIDC JWT claiming `repo:roleloop/shopfast:ref:refs/heads/main`, and the Cloud STS exchanges it for a scoped temporary role.",
              keyIdea: "Federation lets CI/CD and multi-cloud workloads exchange short-lived OIDC JWTs with zero stored secrets.",
              whatChanged: [
                "Cloud trust policy checks exact `sub` claim (`main` branch only!)",
                "Pull requests from forks cannot assume the production deploy role",
              ],
              notice: "Always lock the OIDC trust condition to the EXACT repository AND branch (`ref:refs/heads/main`), never wildcard repos!",
              code: `# Cloud IAM OIDC Trust Policy Condition (strict repo + main branch!)
"StringEquals": {
  "token.actions.githubusercontent.com:sub":
    "repo:roleloop/shopfast:ref:refs/heads/main"
}`,
              activeLines: [2, 3, 4],
              packet: "Federated OIDC",
              telemetry: [
                tm("CI Secrets", "0 Cloud Keys", "ok"),
                tm("Branch Lock", "main Only", "ok"),
                tm("Fork PRs", "Blocked", "ok"),
              ],
              stages: [
                st("gha", "CI Main Build", "5m OIDC JWT", "done"),
                st("sts", "Trust Check", "Exact Repo+Ref", "active", "Verified"),
                st("cld", "Temp Role", "Scoped Deploy", "done"),
              ],
              inspect: [
                kv("sub_claim", "repo:.../main", true),
                kv("fork_access", "Denied"),
                kv("stored_keys", "0"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Orphaned Service Accounts & Over-Scoped AI Agents",
              explanation:
                "Decommissioned microservices often leave behind active service accounts with prod DB permissions—and new AI agents handed broad admin tokens can accidentally delete data via prompt injection!",
              keyIdea: "Assign every service & AI agent an owner, tight read/write scopes, and auto-disable unused NHIs after 60 days.",
              whatChanged: [
                "Automated hygiene job disables 18 dormant service accounts (>60d idle)",
                "AI support agent restricted to read-only KB + human-approved actions",
              ],
              notice: "Never share one 'shared-service-account' across 10 apps—each workload needs its own unique identity.",
              code: `# Every Non-Human Identity requires an owner + tight scope
nhi_policy:
  unique_per_workload: true
  owner_tag_required:  true
  auto_disable_idle_days: 60`,
              activeLines: [3, 4, 5],
              packet: "NHI Hygiene",
              telemetry: [
                tm("Orphaned SAs", "18 Disabled", "ok"),
                tm("Shared SAs", "0", "ok"),
                tm("Agent Scope", "Least Priv", "ok"),
              ],
              stages: [
                st("orp", "18 Idle SAs", "Unused >60d", "error", "Orphaned"),
                st("hyg", "Auto-Disable", "Revoke Tokens", "active", "Cleaned"),
                st("ok", "1 SA / App", "Owned & Tight", "done"),
              ],
              inspect: [
                kv("idle_cutoff", "60 days", true),
                kv("shared_accounts", "0"),
                kv("agent_guard", "Scoped"),
              ],
            },
          ]
        ),
      ],
    },
    {
      moduleNumber: 3,
      title: "Defense, SOC & Compliance",
      lessons: [
        makeCyberLesson(
          "cy-09-firewalls-waf-ddos",
          3,
          "Firewalls, WAF & DDoS Mitigation",
          "yaml",
          `rules = ["UNION SELECT", "<script>", "../etc/passwd"]
def waf_inspect(req_path, rps):
    if rps > 200:
        return "429 RATE_LIMITED (L7 Flood)"
    if any(sig.lower() in req_path.lower() for sig in rules):
        return "403 WAF_BLOCKED (OWASP Signature)"
    return "200 ALLOWED"

print("Normal:", waf_inspect("/api/products?cat=shoes", 12))
print("SQLi:", waf_inspect("/api/products?id=1 UNION SELECT *", 5))
print("Bot flood:", waf_inspect("/api/login", 950))`,
          [
            {
              tag: "CONCEPT",
              title: "1. Network Firewalls (L3/L4) vs Web App Firewalls (L7 WAF)",
              explanation:
                "A Network Firewall filters IP addresses and TCP/UDP ports (e.g., allow port 443, drop port 22). A WAF inspects the actual HTTP payload inside port 443 to block SQL Injection, XSS, and credential-stuffing bots.",
              keyIdea: "L3/L4 Firewalls guard ports & IPs; L7 WAFs inspect HTTP headers, paths, and bodies.",
              whatChanged: [
                "L4 Security Group drops all traffic except HTTPS 443",
                "L7 WAF blocks `' OR 1=1--` SQLi probe before it reaches ShopFast API",
              ],
              notice: "A WAF is defense-in-depth—still use parameterized SQL queries in your application code!",
              code: `# Defense-in-depth at ShopFast Edge:
L4_Firewall: allow TCP 443 only (drop 22, 3306, 5432)
L7_WAF:      block OWASP Core Rule Set (SQLi, XSS, Path Traversal)`,
              activeLines: [2, 3],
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
                st("api", "ShopFast API", "Protected", "done"),
              ],
              inspect: [
                kv("l4_layer", "IP + Port", true),
                kv("l7_layer", "HTTP Payload", true),
                kv("action", "403 Block"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Volumetric L3/L4 DDoS Absorption at the Anycast Edge",
              explanation:
                "During a 400 Gbps SYN/UDP flood against FinPay, a single data-center router would saturate instantly. Anycast DDoS scrubbing centers spread the flood across 300+ global PoPs and drop malformed SYN packets via SYN cookies.",
              keyIdea: "Absorb volumetric DDoS at the global Anycast edge—never let terabit floods reach your origin VPC.",
              whatChanged: [
                "Anycast BGP distributes 400 Gbps flood across 300 edge PoPs",
                "SYN cookies drop spoofed half-open handshakes at line rate",
              ],
              notice: "Hide your origin server's real IP behind the CDN/WAF and allowlist only CDN IPs in your origin SG!",
              code: `# Origin protection: accept traffic ONLY from Edge WAF/CDN
origin_alb_sg:
  ingress_from: [edge_cdn_managed_prefix_list] # Direct IP flood blocked!
  ddos_shield:  anycast_syn_cookies_enabled`,
              activeLines: [3, 4],
              packet: "Anycast Scrub",
              telemetry: [
                tm("Attack Peak", "400 Gbps", "warn"),
                tm("Dropped Edge", "99.9%", "ok"),
                tm("Origin CPU", "18% Calm", "ok"),
              ],
              stages: [
                st("bot", "Botnet 400G", "SYN/UDP Flood", "error", "DDoS"),
                st("scb", "Anycast Scrub", "SYN Cookies", "active", "300 PoPs"),
                st("org", "FinPay Origin", "100% Online", "done"),
              ],
              inspect: [
                kv("attack_type", "L3/L4 Volumetric", true),
                kv("mitigation", "Anycast + SYN Cookie"),
                kv("origin_ip", "Hidden"),
              ],
            },
            {
              tag: "STATE",
              title: "3. L7 Rate Limiting & Bot Mitigation on Expensive Endpoints",
              explanation:
                "Sophisticated L7 DDoS attacks send valid-looking HTTPS requests to expensive endpoints like `/api/login` or `/api/search`. Adaptive rate limits (per IP/ASN/TLS fingerprint) return `429` before DB pools exhaust.",
              keyIdea: "Put strict per-endpoint rate limits on login, password reset, checkout, and search routes.",
              whatChanged: [
                "Rate rule caps `/api/login` at 10 req/min per IP + JA4 fingerprint",
                "Credential-stuffing botnet receives 429s while real users log in fine",
              ],
              notice: "Return `Retry-After` headers on 429s so well-behaved API clients back off cleanly.",
              code: `rate_limits:
  - path: "/api/login"
    limit: "10 req / 1m per IP"
    action: "429 + JS Challenge"
  - path: "/api/search"
    limit: "60 req / 1m per IP"`,
              activeLines: [2, 3, 4],
              packet: "L7 Rate Limit",
              telemetry: [
                tm("Bots Blocked", "98.7%", "ok"),
                tm("Real Users", "200 OK", "ok"),
                tm("DB Load", "Stable", "ok"),
              ],
              stages: [
                st("bot", "Login Bots", "950 req/sec", "error", "L7 Flood"),
                st("rl", "Edge Rate Lim", "10/m -> 429", "active", "Throttled"),
                st("usr", "Real Shoppers", "Smooth 200", "done"),
              ],
              inspect: [
                kv("endpoint", "/api/login", true),
                kv("threshold", "10 req/min"),
                kv("status", "429 Too Many"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: WAF False Positives Blocking Legitimate Users",
              explanation:
                "Turning a brand-new WAF rule straight to `BLOCK` mode can accidentally block real PulseHealth clinicians typing notes like 'select a date from...'! Always roll out new rules in `COUNT / LOG` mode first.",
              keyIdea: "Deploy new WAF rules in Count mode for 48 hours, tune false positives, then switch to Block.",
              whatChanged: [
                "New OWASP rule ran in Count mode for 48h and flagged 2 false positives",
                "Added path exception for rich-text notes before enabling Block mode",
              ],
              notice: "Never expose your origin IP in DNS records (like old `mail.` or `dev.` A-records) or attackers will bypass the WAF!",
              code: `# Safe WAF rollout lifecycle
rule_mode: COUNT # 1. Observe 48h -> inspect false positives
# rule_mode: BLOCK # 2. Enforce after tuning exceptions`,
              activeLines: [2, 3],
              packet: "Count-First WAF",
              telemetry: [
                tm("False Blocks", "0%", "ok"),
                tm("Rollout", "Count -> Block", "ok"),
                tm("WAF Bypass", "None", "ok"),
              ],
              stages: [
                st("cnt", "Count Mode", "48h Dry-Run", "done"),
                st("tun", "Tune Rules", "Fix 2 False+", "active", "Verified"),
                st("blk", "Block Mode", "Safe Enforce", "done"),
              ],
              inspect: [
                kv("phase_1", "COUNT (48h)", true),
                kv("phase_2", "BLOCK"),
                kv("false_positives", "0"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-10-ids-ips-network-detection",
          3,
          "IDS/IPS & Network Detection",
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
              title: "1. IDS (Passive Watchdog) vs IPS (Inline Blocker)",
              explanation:
                "An Intrusion Detection System (IDS) inspects a mirrored copy of network traffic and alerts the SOC without slowing packets. An Intrusion Prevention System (IPS) sits inline and actively drops malicious packets in real time.",
              keyIdea: "IDS observes out-of-band (zero latency impact); IPS sits inline (blocks threats, needs high reliability).",
              whatChanged: [
                "IDS mirrors VPC flow traffic to detect lateral port scans",
                "Inline IPS drops known exploit payload before reaching StreamOps node",
              ],
              notice: "Always configure inline IPS with fail-open vs fail-closed policy matching the system's availability SLA.",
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
                kv("placement", "Mirror vs Inline"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Signature Detection vs Behavioral Anomaly Detection",
              explanation:
                "Signature rules (Suricata / Snort) instantly catch known exploits like Log4Shell. Behavioral NDR catches brand-new zero-days—like a PulseHealth billing server suddenly exfiltrating 4 GB at 2 AM to an unseen IP.",
              keyIdea: "Signatures catch known threats with low noise; behavior baselines catch novel zero-days and insider leaks.",
              whatChanged: [
                "Suricata signature flags known exploit string immediately",
                "Behavioral baseline catches unusual 2 AM 4 GB outbound transfer",
              ],
              notice: "Combine both: signatures stop commodity scanners; anomalies catch stealthy post-compromise attackers.",
              code: `# Suricata signature + behavioral anomaly rule
alert http any any -> $HOME_NET any (msg:"Log4j JNDI Probe"; content:"jndi:ldap"; sid:1001;)
# Anomaly: billing_pod egress > 5x 30-day baseline -> HIGH ALERT`,
              activeLines: [2, 3],
              packet: "Sig + Anomaly",
              telemetry: [
                tm("Known CVEs", "Signature Hit", "ok"),
                tm("Zero-Days", "Anomaly Flag", "ok"),
                tm("Exfil Caught", "4 GB @ 2AM", "warn"),
              ],
              stages: [
                st("sig", "Signature DB", "Known Exploits", "done"),
                st("beh", "Behavior ML", "4GB @ 2AM Spike", "active", "Anomaly!"),
                st("soc", "SOC Alert", "Investigate Now", "done"),
              ],
              inspect: [
                kv("detection_1", "Signature", true),
                kv("detection_2", "Behavioral ML", true),
                kv("exfil_gb", "4.0 GB"),
              ],
            },
            {
              tag: "STATE",
              title: "3. Detecting Encrypted Threats via Metadata (DNS, JA4 & Beaconing)",
              explanation:
                "95% of traffic is TLS-encrypted, so how does Network Detection catch malware without breaking HTTPS? By analyzing DNS queries (DGA random domains), TLS JA4 fingerprints, and periodic C2 beaconing (exact 60s heartbeat).",
              keyIdea: "Even without decrypting TLS, DNS logs + flow timing + JA4 fingerprints expose command-and-control.",
              whatChanged: [
                "NDR detects exact 60-second periodic outbound beacon from `10.0.1.8`",
                "DNS query to newly registered domain triggers auto-isolation",
              ],
              notice: "Log every internal DNS query—DNS logs are one of the highest-signal, lowest-cost security datasets.",
              code: `# Encrypted C2 detection without TLS decryption:
signals:
  - dns_domain_age_days < 7
  - periodic_beacon_jitter < 2% (every 60s)
  - ja4_tls_fingerprint in known_malware_list`,
              activeLines: [3, 4, 5],
              packet: "Beacon Detect",
              telemetry: [
                tm("TLS Break", "Not Needed", "ok"),
                tm("C2 Beacon", "60s Caught!", "warn"),
                tm("DNS Signal", "High Fidelity", "ok"),
              ],
              stages: [
                st("tls", "HTTPS Flow", "Encrypted Blob", "done"),
                st("meta", "Flow + DNS", "60s Beacon + JA4", "active", "Metadata"),
                st("al", "C2 Detected", "Host Isolated", "done"),
              ],
              inspect: [
                kv("beacon_sec", "60s periodic", true),
                kv("dns_age", "2 days old"),
                kv("tls_decrypted", "No"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Blind East-West Traffic & Unfiltered Egress",
              explanation:
                "Monitoring only North-South internet traffic leaves attackers invisible once they land inside your VPC. And allowing unrestricted outbound internet (`0.0.0.0/0`) from database subnets makes data exfiltration trivial!",
              keyIdea: "Enable VPC Flow Logs on internal subnets and restrict production egress to approved domain allowlists.",
              whatChanged: [
                "VPC Flow Logs + DNS Query Logs enabled across all prod subnets",
                "Egress firewall blocks direct outbound internet from DB subnets",
              ],
              notice: "Restricting outbound egress stops 90% of reverse shells and malware payload downloads cold.",
              code: `# Egress allowlist for FinPay production subnets
egress_policy:
  db_subnet:   DENY_ALL_INTERNET
  app_subnet:  ALLOW_LIST [api.stripe.com, kms.region.cloud]`,
              activeLines: [3, 4],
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
                kv("reverse_shell", "Blocked"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-11-soc-siem-soar-mitre",
          3,
          "SOC (SIEM/SOAR/EDR) & MITRE ATT&CK",
          "yaml",
          `events = [
    {"user": "dev1", "tactic": "TA0006", "event": "failed_mfa_x8"},
    {"user": "dev1", "tactic": "TA0003", "event": "new_iam_access_key_created"},
]
if len({e["tactic"] for e in events}) >= 2:
    print("SIEM CORRELATION P1 -> SOAR Playbook: Revoke key + Isolate laptop + Page SOC")`,
          [
            {
              tag: "CONCEPT",
              title: "1. EDR, SIEM & SOAR: The Modern SOC Stack",
              explanation:
                "EDR watches every laptop and server process (catch malicious PowerShell/curl). SIEM aggregates and correlates logs from EDR, CloudTrail, IdP, and WAF. SOAR executes automated response playbooks in seconds.",
              keyIdea: "EDR = endpoint sensor; SIEM = central correlation brain; SOAR = automated response hands.",
              whatChanged: [
                "CloudTrail + IdP + EDR stream normalized events into SIEM",
                "SIEM correlates multi-source attack chain into 1 high-confidence alert",
              ],
              notice: "Single-event alerts are noisy; correlating 2+ signals across IdP + CloudTrail creates crisp P1 alerts.",
              code: `# SOC Pipeline: Detect -> Correlate -> Automate
EDR (Endpoint) + IdP + CloudTrail -> SIEM (Correlate) -> SOAR (Contain)`,
              activeLines: [2],
              packet: "SOC Stack Flow",
              telemetry: [
                tm("EDR", "Host Sensor", "ok"),
                tm("SIEM", "Correlator", "ok"),
                tm("SOAR", "Auto-Contain", "ok"),
              ],
              stages: [
                st("edr", "EDR + Logs", "Host & Cloud", "done"),
                st("sim", "SIEM Engine", "Correlate P1", "active", "Multi-Signal"),
                st("sor", "SOAR Bot", "Contain 12s", "done"),
              ],
              inspect: [
                kv("edr_role", "Endpoint Telemetry", true),
                kv("siem_role", "Log Correlation", true),
                kv("soar_role", "Auto Playbook"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Mapping Attack Chains With MITRE ATT&CK",
              explanation:
                "MITRE ATT&CK catalogs real-world adversary Tactics (WHY: Initial Access, Persistence, Exfiltration) and Techniques (HOW: T1078 Valid Accounts, T1098 Account Manipulation). FinPay maps every SIEM rule to ATT&CK to spot coverage gaps.",
              keyIdea: "MITRE ATT&CK gives defenders a shared map to measure detection coverage against real attacker steps.",
              whatChanged: [
                "Mapped suspicious IAM key creation to `T1098` (Persistence)",
                "Coverage heatmap reveals missing detection on `T1530` (Cloud Storage)",
              ],
              notice: "You don't need 100% of every ATT&CK technique—prioritize techniques targeting your actual cloud stack.",
              code: `# SIEM Detection Rule tagged with MITRE ATT&CK
rule_name: "Suspicious IAM Key Created After MFA Failures"
mitre_tactics:    [TA0006_Credential_Access, TA0003_Persistence]
mitre_techniques: [T1110, T1098.001]
severity: HIGH`,
              activeLines: [2, 3, 4],
              packet: "MITRE Mapping",
              telemetry: [
                tm("Tactics", "2 Chained", "warn"),
                tm("Technique", "T1098.001", "ok"),
                tm("Confidence", "High (P1)", "ok"),
              ],
              stages: [
                st("t1", "TA0006 Creds", "8x MFA Fails", "error", "T1110"),
                st("t2", "TA0003 Pers", "New IAM Key", "error", "T1098.001"),
                st("map", "ATT&CK Map", "Chain Caught!", "active", "High Alert"),
              ],
              inspect: [
                kv("tactic", "Persistence", true),
                kv("technique", "T1098.001"),
                kv("gap_tracking", "Heatmap"),
              ],
            },
            {
              tag: "STATE",
              title: "3. SOAR Playbooks Contain Threats in 15 Seconds",
              explanation:
                "At 3 AM, waiting 25 minutes for a sleepy analyst to manually log into AWS and disable a leaked key is too slow. SOAR automatically disables the new IAM key, revokes IdP sessions, enriches the IP, and opens a Slack war room in 15 seconds.",
              keyIdea: "Automate reversible containment actions (revoke session, disable key) via SOAR; keep destructive actions human-approved.",
              whatChanged: [
                "SOAR disables newly minted IAM key within 12 seconds of creation",
                "Analyst wakes up to a pre-enriched ticket with threat already contained",
              ],
              notice: "Build guardrails into SOAR so a buggy playbook can never auto-lock out your Break-Glass or prod service roles!",
              code: `soar_playbook: compromised_iam_key
steps:
  1. iam.disable_access_key(key_id)     # Reversible containment
  2. idp.revoke_user_sessions(user_id)
  3. slack.open_incident_channel(severity="P1", evidence=enriched)`,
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
                kv("mttc_sec", "12s", true),
                kv("key_disabled", "True"),
                kv("sessions_cut", "True"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Alert Fatigue & Missing Detection Engineering Tests",
              explanation:
                "A SOC drowning in 1,500 low-fidelity alerts per day misses the ONE real ransomware alert! Treat SIEM rules as code: test them with Purple Team simulations and delete or tune noisy rules weekly.",
              keyIdea: "Measure true-positive ratio per SIEM rule—fewer high-fidelity alerts beat thousands of ignored pings.",
              whatChanged: [
                "Pruned 40 noisy rules; daily alert queue drops from 400 to 14",
                "Weekly Purple Team test verifies `T1098` rule still fires end-to-end",
              ],
              notice: "Detection-as-Code (Sigma rules in Git with unit tests) stops silent pipeline breakage.",
              code: `# Detection-as-Code CI check
sigma_rules/finpay_iam_key_abuse.yml -> unit_test: PASS
true_positive_rate_30d: 89% (Healthy > 70%)`,
              activeLines: [2, 3],
              packet: "Sigma CI Test",
              telemetry: [
                tm("Daily Alerts", "400 -> 14", "ok"),
                tm("True Pos", "89%", "ok"),
                tm("Purple Test", "Weekly Pass", "ok"),
              ],
              stages: [
                st("bad", "1500 Alerts/d", "SOC Burnout!", "error", "Noise"),
                st("dac", "Sigma as Code", "Tuned & Tested", "active", "89% TP"),
                st("ok", "14 Crisp P1s", "Zero Misses", "done"),
              ],
              inspect: [
                kv("alerts_per_day", "14", true),
                kv("true_positive", "89%"),
                kv("purple_team", "Weekly"),
              ],
            },
          ]
        ),
        makeCyberLesson(
          "cy-12-incident-response-soc2",
          3,
          "Incident Response & SOC 2 / ISO Compliance",
          "yaml",
          `phases = ["1.Preparation", "2.Detection", "3.Containment", "4.Eradication", "5.Recovery", "6.Post-Mortem"]
evidence = {"mfa_100pct": True, "change_pr_reviewed": True, "backups_tested": True, "ir_drill_done": True}
print("IR Lifecycle:", " -> ".join(phases))
print("SOC 2 Readiness:", "AUDIT_READY" if all(evidence.values()) else "GAPS_FOUND")`,
          [
            {
              tag: "CONCEPT",
              title: "1. The 6-Phase NIST Incident Response Lifecycle",
              explanation:
                "When a breach hits PulseHealth, panic destroys evidence. The NIST IR playbook follows 6 disciplined steps: Preparation -> Detection & Analysis -> Containment -> Eradication -> Recovery -> Lessons Learned.",
              keyIdea: "Contain the bleeding FIRST (isolate host/revoke keys), preserve forensic evidence, then eradicate.",
              whatChanged: [
                "Incident Commander declared; roles split (IC, Comms, Forensics)",
                "Compromised container snapshotted for forensics before termination",
              ],
              notice: "Never immediately `rm -rf` or reboot a compromised server—snapshot disk & RAM first so forensics can find root cause!",
              code: `# NIST SP 800-61 Incident Response Lifecycle
1. Prepare     (runbooks, backups, tabletop drills)
2. Detect      (SIEM/EDR triage, declare severity)
3. Contain     (isolate host, snapshot disk, rotate creds)
4. Eradicate -> 5. Recover -> 6. Blameless Post-Mortem`,
              activeLines: [2, 3, 4],
              packet: "NIST IR Flow",
              telemetry: [
                tm("Standard", "NIST 800-61", "ok"),
                tm("Forensics", "Snapshotted", "ok"),
                tm("Commander", "Assigned", "ok"),
              ],
              stages: [
                st("det", "Detect/Triage", "Declare SEV-1", "done"),
                st("cnt", "Contain First", "Isolate + Snap", "active", "Preserve RAM"),
                st("erd", "Eradicate", "Patch Root", "idle"),
                st("rec", "Recover", "Clean Restore", "idle"),
              ],
              inspect: [
                kv("first_action", "Contain + Snapshot", true),
                kv("ic_assigned", "True"),
                kv("reboot_before_snap", "Never"),
              ],
            },
            {
              tag: "FLOW",
              title: "2. Blameless Post-Mortems Turn Incidents Into Permanent Fixes",
              explanation:
                "After FinPay recovers from an incident, the team writes a blameless post-mortem within 48 hours: exact timeline, root cause ('what system guardrail failed?', not 'who messed up?'), and tracked engineering action items.",
              keyIdea: "Blame hides bugs; blameless post-mortems fix the system so no human can repeat the mistake.",
              whatChanged: [
                "Timeline documented from T+0 detection to T+38m full recovery",
                "2 automated CI guardrails shipped to prevent recurrence permanently",
              ],
              notice: "Track post-mortem action items with owners and due dates—an untracked doc doesn't prevent the next outage.",
              code: `post_mortem:
  incident: INC-512
  root_cause: "Missing CI check allowed unreviewed IAM policy deploy"
  preventive_actions:
    - "Require 2-reviewer CODEOWNERS on terraform/iam/*"
    - "Add automated policy lint in GitHub Actions"`,
              activeLines: [3, 5, 6],
              packet: "Blameless RCA",
              telemetry: [
                tm("Culture", "Blameless", "ok"),
                tm("Action Items", "2 Shipped", "ok"),
                tm("Repeat Rate", "0%", "ok"),
              ],
              stages: [
                st("tl", "Timeline", "T+0 to T+38m", "done"),
                st("rc", "System RCA", "Fix Guardrail", "active", "Blameless"),
                st("ci", "CI Prevention", "Shipped Permanent", "done"),
              ],
              inspect: [
                kv("incident", "INC-512", true),
                kv("focus", "System Guardrails"),
                kv("sla_writeup", "48 hours"),
              ],
            },
            {
              tag: "STATE",
              title: "3. SOC 2 Type II & ISO 27001 Continuous Compliance",
              explanation:
                "Enterprise buyers ask ShopFast for a SOC 2 Type II report or ISO 27001 certification before signing contracts. Type I checks controls at one point in time; Type II proves controls operated continuously over 6–12 months across Security, Availability, Confidentiality, Integrity, and Privacy.",
              keyIdea: "Compliance is continuous evidence of real security controls—automate evidence collection from Git, IdP, and Cloud.",
              whatChanged: [
                "Automated compliance checks verify 100% PR reviews, MFA, and encryption daily",
                "Auditor pulls clean 12-month evidence trail in hours instead of weeks",
              ],
              notice: "SOC 2 Type II is what enterprise procurement teams actually ask for—start collecting evidence early!",
              code: `# Continuous SOC 2 Type II Automated Controls
controls:
  CC6.1_Access:   "100% SSO + FIDO2 MFA + quarterly access review"
  CC8.1_Change:   "Branch protection + CI tests + peer PR approval"
  A1.2_Recovery:  "Encrypted daily backups + quarterly restore test"`,
              activeLines: [3, 4, 5],
              packet: "SOC 2 Type II",
              telemetry: [
                tm("Audit Type", "SOC 2 Type II", "ok"),
                tm("Evidence", "Auto-Collected", "ok"),
                tm("Controls", "100% Passing", "ok"),
              ],
              stages: [
                st("ctl", "Live Controls", "MFA + PR + Enc", "done"),
                st("evd", "Auto Evidence", "12-Month Log", "active", "Type II"),
                st("aud", "Clean Report", "Enterprise Ready", "done"),
              ],
              inspect: [
                kv("report_type", "SOC 2 Type II", true),
                kv("iso_aligned", "ISO 27001"),
                kv("prep_time", "Hours (Auto)"),
              ],
            },
            {
              tag: "WATCH OUT",
              title: "4. Watch Out: Checkbox Compliance That Fails Real Attacks",
              explanation:
                "Passing a once-a-year spreadsheet audit while ignoring unpatched critical CVEs or untested backups gives a false sense of security. Real resilience means continuous patching, tabletop IR drills, and real backup restores.",
              keyIdea: "Compliance is the floor, not the ceiling—prove your controls work with live drills and continuous scanning.",
              whatChanged: [
                "Replaced annual screenshot scramble with daily automated drift checks",
                "Quarterly tabletop IR drill trained Engineering, Legal, and Comms together",
              ],
              notice: "Know your regulatory breach notification clocks (e.g., 72 hours under GDPR) BEFORE an incident happens!",
              code: `# Beyond checkbox compliance:
# 1. Automated daily CVE & cloud posture scanning
# 2. Quarterly tabletop IR drill (Eng + Security + Legal)
# 3. 72-hour GDPR / regulatory notification runbook ready`,
              activeLines: [2, 3, 4],
              packet: "Real Resilience",
              telemetry: [
                tm("Drift Checks", "Daily Auto", "ok"),
                tm("IR Tabletop", "Quarterly", "ok"),
                tm("GDPR Clock", "72h Ready", "ok"),
              ],
              stages: [
                st("bad", "Paper Audit", "Fails Breach!", "error", "Checkbox"),
                st("drl", "Live Drills", "Eng + Legal", "active", "Quarterly"),
                st("ok", "True Posture", "Audit + Secure", "done"),
              ],
              inspect: [
                kv("posture_check", "Daily Automated", true),
                kv("tabletop_drill", "Quarterly"),
                kv("breach_sla", "72h Runbook"),
              ],
            },
          ]
        ),
      ],
    },
  ],
};
