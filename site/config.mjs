// Where this project lives. Two facts, and everything else on the site follows from them.
//
// SITE_URL  The address the site is served from, for example "https://example.org", with no slash at the end.
//           Empty: no address is printed anywhere (no canonical link, none in the citation).
// REPO_URL  The public home of the code, for example "https://github.com/some-group/some-repository".
//           Empty: the repository has no public home yet, so every page offers the files themselves
//           (/files and the zip) where it would say "Edit on GitHub", and prints HOME_NOTE once.
export const SITE_URL = "https://tackle-lymphoma.vercel.app";
export const REPO_URL = "";

export const HOME_NOTE = "The code is public on GitHub and open for issues and pull requests.";

// The one-file download of the whole project, written by the build.
export const ZIP_PATH = "/tackle-lymphoma.zip";
