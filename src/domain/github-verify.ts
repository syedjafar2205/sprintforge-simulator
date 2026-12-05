export interface GithubPrVerification {
  status: "verified" | "not_found" | "skipped";
  state?: string;
  merged?: boolean;
  author?: string;
  authorMatches?: boolean;
  title?: string;
  reason?: string;
}

const GITHUB_PR_PATTERN = /^https:\/\/github\.com\/([^/\s]+)\/([^/\s]+)\/pull\/(\d+)/i;

export async function verifyPublicGithubPrUrl(
  prUrl: string,
  expectedGithubUsername?: string
): Promise<GithubPrVerification> {
  const match = prUrl.trim().match(GITHUB_PR_PATTERN);
  if (!match) {
    return { status: "skipped", reason: "Not a GitHub PR URL" };
  }
  if (process.env.VITEST) {
    return { status: "skipped", reason: "Skipped in unit test environment" };
  }

  const [, owner, repo, pullNumber] = match;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "RoleLoop-Verifier/1.0",
    };
    if (process.env.GITHUB_API_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_API_TOKEN}`;
    }

    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(pullNumber)}`,
      { headers, signal: controller.signal }
    );

    if (res.status === 404) {
      return { status: "not_found", reason: "Public PR not found on GitHub" };
    }
    if (!res.ok) {
      return { status: "skipped", reason: `GitHub API returned ${res.status}` };
    }

    const data = (await res.json()) as {
      state?: string;
      merged?: boolean;
      title?: string;
      user?: { login?: string };
    };
    const author = data.user?.login;
    const authorMatches =
      expectedGithubUsername && author
        ? author.toLowerCase() === expectedGithubUsername.trim().toLowerCase()
        : undefined;

    return {
      status: "verified",
      state: data.state,
      merged: Boolean(data.merged),
      author,
      authorMatches,
      title: data.title,
    };
  } catch {
    return { status: "skipped", reason: "GitHub API unavailable or timed out" };
  } finally {
    clearTimeout(timer);
  }
}
