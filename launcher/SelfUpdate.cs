// The launcher keeps itself up to date too, so nobody has to download it twice. The game download holds its source
// code; when that changes, it is compiled here with the compiler that comes with Windows and put in place of the
// running program. A version that does not build or does not start is never put in place.
// Keep Program.Main's "--check" working: every version is tried with it before it replaces the one before.
using System;
using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Text;

partial class Launcher
{
    static string Installed { get { return Path.Combine(Home, "TyraMMO.exe"); } }
    static string BuiltFrom { get { return Path.Combine(Home, "launcher.txt"); } }

    // One number for all the launcher's sources.
    static string SourceStamp(string folder)
    {
        var files = Directory.GetFiles(folder, "*.cs");
        Array.Sort(files, StringComparer.OrdinalIgnoreCase);
        var all = new StringBuilder(File.ReadAllText(Path.Combine(folder, "build.rsp")));
        foreach (var file in files) all.Append(Path.GetFileName(file)).Append(File.ReadAllText(file));
        using (var sha = SHA256.Create()) return Convert.ToBase64String(sha.ComputeHash(Encoding.UTF8.GetBytes(all.ToString().Replace("\r\n", "\n"))));
    }

    static bool Run(string program, string arguments, string folder)
    {
        var start = new ProcessStartInfo(program, arguments) { UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = folder };
        using (var process = Process.Start(start))
        {
            if (!process.WaitForExit(60000)) { process.Kill(); return false; }
            return process.ExitCode == 0;
        }
    }

    // True when a newer launcher has been put in place of this one.
    static bool UpdateSelf()
    {
        try
        {
            string source = Path.Combine(GameDir, "launcher");
            if (!File.Exists(Path.Combine(source, "build.rsp"))) return false;
            string stamp = SourceStamp(source);
            if (File.Exists(BuiltFrom) && File.ReadAllText(BuiltFrom) == stamp) return false;

            string windows = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
            string compiler = Path.Combine(windows, @"Microsoft.NET\Framework64\v4.0.30319\csc.exe");
            if (!File.Exists(compiler)) compiler = Path.Combine(windows, @"Microsoft.NET\Framework\v4.0.30319\csc.exe");
            string next = Path.Combine(Home, "TyraMMO.next.exe"), old = Path.Combine(Home, "TyraMMO.old.exe");
            File.Delete(next);
            if (!Run(compiler, "@build.rsp \"/out:" + next + "\" *.cs", source) || !Run(next, "--check", Home)) return false;

            File.Delete(old);
            if (File.Exists(Installed)) File.Move(Installed, old);     // a running program can be renamed, not overwritten
            try { File.Move(next, Installed); }
            catch { File.Move(old, Installed); throw; }
            File.WriteAllText(BuiltFrom, stamp);
            return true;
        }
        catch (Exception) { return false; }       // stays as it is, and tries again next time
    }
}