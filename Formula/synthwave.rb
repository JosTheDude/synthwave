class Synthwave < Formula
  desc "Tiny, vibey terminal radio for Lofi Girl's live streams"
  homepage "https://github.com/JosTheDude/synthwave"
  url "https://github.com/JosTheDude/synthwave.git", revision: "2413108fc48bc1c435bdc100c17387877289249d"
  version "0.2.0-2413108"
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
