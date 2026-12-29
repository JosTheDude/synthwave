class Synthwave < Formula
  desc "Tiny, vibey terminal radio for Lofi Girl's live streams"
  homepage "https://github.com/JosTheDude/synthwave"
  url "https://github.com/JosTheDude/synthwave.git", revision: "274e9c1a4e8d5d52b20483277c8843a22a2940e5"
  version "0.2.0-274e9c1"
  license "MIT"
  head "https://github.com/JosTheDude/synthwave.git", branch: "main"

  depends_on "bun" => :build # installs the locked dependencies; scriptc compiles the TypeScript to one executable
  depends_on "mpv"
  depends_on "yt-dlp"

  def install
    system "bun", "install", "--frozen-lockfile"
    commit = build.head? ? Utils.git_head : version.to_s.split("-").last
    inreplace "src/build.ts", 'COMMIT = ""', "COMMIT = \"#{commit}\"" # for the update check
    system "bun", "run", "build"
    bin.install "dist/synthwave"
  end

  test do
    # with no mpv on PATH it stops before the TUI starts, which shows the binary runs
    assert_match "needs mpv", shell_output("PATH=/usr/bin:/bin #{bin}/synthwave 2>&1", 1)
  end
end
