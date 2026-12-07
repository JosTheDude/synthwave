class Synthwave < Formula
  desc "Tiny, vibey terminal radio for Lofi Girl's live streams"
  homepage "https://github.com/JosTheDude/synthwave"
  url "https://github.com/JosTheDude/synthwave.git", revision: "02dcebd5e05c55e04d56cb9e92b027d8a1a55e05"
  version "0.2.0-02dcebd"
  license "MIT"
  head "https://github.com/JosTheDude/synthwave.git", branch: "main"

  depends_on "node" => :build # scriptc compiles the TypeScript to one native executable
  depends_on "mpv"
  depends_on "yt-dlp"

  def install
    system "npm", "install", "--no-audit", "--no-fund"
    commit = build.head? ? Utils.git_head : version.to_s.split("-").last
    (buildpath/"src/build.ts").write "export const COMMIT = \"#{commit}\"\n" # for the update check
    system "npx", "scriptc", "build", "src/main.ts", "-o", "synthwave" # also leaves its LLVM IR beside it
    bin.install "synthwave"
  end

  test do
    # with no mpv on PATH it stops before the TUI starts, which shows the binary runs
    assert_match "needs mpv", shell_output("PATH=/usr/bin:/bin #{bin}/synthwave 2>&1", 1)
  end
end
