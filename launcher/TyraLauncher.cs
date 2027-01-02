// The Tyra MMO launcher: one program that installs itself, keeps the game up to date from GitHub,
// signs you in to the server and starts the game.
// Build with launcher/build.ps1 (uses the compiler that comes with Windows, so keep to C# 5).
// It updates itself from these sources (SelfUpdate.cs); new references go in build.rsp.
// TYRA_HOME (a folder) installs there and skips the shortcuts, for testing.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.WebSockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

partial class Launcher : Form
{
    const string Repo = "Tyraxdd/tyra-mmo";
    const string Address = "http://localhost:8766/";   // always the same, so the browser keeps your character's sign-in

    static readonly string TestHome = Environment.GetEnvironmentVariable("TYRA_HOME");
    static readonly string Home = !string.IsNullOrEmpty(TestHome) ? Path.GetFullPath(TestHome)
        : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "TyraMMO");
    static string GameDir { get { return Path.Combine(Home, "game"); } }
    static string VersionFile { get { return Path.Combine(Home, "version.txt"); } }

    readonly Label status = new Label();
    readonly ProgressBar bar = new ProgressBar();
    readonly Button play = new Button();
    readonly Button retry = new Button();
    HttpListener listener;
    readonly object patching = new object();

    [STAThread]
    static int Main(string[] args)
    {
        // asked of a freshly built version before it is trusted: can it get as far as its window?
        if (args.Length > 0 && args[0] == "--check")
        {
            try { using (var form = new Launcher()) { } return 0; }
            catch (Exception) { return 1; }
        }
        // started by the version before this one, which is on its way out
        if (args.Length > 1 && args[0] == "--after")
        {
            try { Process.GetProcessById(int.Parse(args[1])).WaitForExit(10000); } catch (Exception) { }
        }
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        Application.EnableVisualStyles();
        bool first;
        using (var only = new Mutex(true, "TyraMMOLauncher" + (TestHome ?? "").GetHashCode(), out first))
        {
            if (!first) { MessageBox.Show("The Tyra MMO launcher is already open.", "Tyra MMO"); return 0; }
            try { if (Install(only)) return 0; }
            catch (Exception e) { MessageBox.Show("Could not install: " + e.Message, "Tyra MMO"); return 0; }
            Application.Run(new Launcher());
        }
        return 0;
    }

    // Run from anywhere else, the program copies itself into its folder, makes the shortcuts and starts that copy.
    static bool Install(Mutex only)
    {
        string me = Assembly.GetExecutingAssembly().Location;
        string installed = Path.Combine(Home, "TyraMMO.exe");
        if (string.Equals(Path.GetFullPath(me), installed, StringComparison.OrdinalIgnoreCase)) return false;
        Directory.CreateDirectory(Home);
        File.Copy(me, installed, true);
        File.Delete(Path.Combine(Home, "launcher.txt"));      // unknown which version this is: look again
        if (string.IsNullOrEmpty(TestHome))
        {
            Shortcut(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), installed);
            Shortcut(Environment.GetFolderPath(Environment.SpecialFolder.Programs), installed);
        }
        only.ReleaseMutex();
        Process.Start(new ProcessStartInfo(installed) { UseShellExecute = false, WorkingDirectory = Home });
        return true;
    }

    static void Shortcut(string folder, string target)
    {
        object shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        object link = shell.GetType().InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell,
            new object[] { Path.Combine(folder, "Tyra MMO.lnk") });
        link.GetType().InvokeMember("TargetPath", BindingFlags.SetProperty, null, link, new object[] { target });
        link.GetType().InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, link, new object[] { Path.GetDirectoryName(target) });
        link.GetType().InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
    }

    Launcher()
    {
        Text = "Tyra MMO";
        ClientSize = new Size(420, 420);
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(24, 34, 36);
        ForeColor = Color.FromArgb(240, 234, 214);
        Font = new Font("Segoe UI", 10);

        var title = new Label { Text = "Tyra MMO", Font = new Font("Georgia", 22), AutoSize = false,
            TextAlign = ContentAlignment.MiddleCenter, Bounds = new Rectangle(0, 10, 420, 44) };
        status.Bounds = new Rectangle(20, 62, 380, 44);
        status.TextAlign = ContentAlignment.MiddleCenter;
        bar.Bounds = new Rectangle(30, 110, 360, 12);
        AddSignIn();
        Style(play, "Play", new Rectangle(150, 366, 120, 38));
        Style(retry, "Check again", new Rectangle(285, 371, 105, 28));
        play.Click += delegate { Play(); };
        retry.Click += delegate { Check(); };
        Controls.AddRange(new Control[] { title, status, bar, play, retry });
        Shown += delegate { Check(); };
    }

    void Style(Button b, string text, Rectangle at)
    {
        b.Text = text; b.Bounds = at; b.FlatStyle = FlatStyle.Flat;
        b.BackColor = Color.FromArgb(46, 70, 66);
        b.FlatAppearance.BorderColor = Color.FromArgb(150, 140, 100);
    }

    void Say(string text, int percent)
    {
        BeginInvoke((Action)delegate
        {
            status.Text = text;
            bar.Visible = percent != -2;
            bar.Style = percent < 0 ? ProgressBarStyle.Marquee : ProgressBarStyle.Continuous;
            if (percent >= 0) bar.Value = Math.Min(100, percent);
        });
    }

    void Check()
    {
        play.Enabled = retry.Enabled = false;
        var work = new Thread(delegate()
        {
            string message;
            try { message = Patch(); }
            catch (Exception e)
            {
                message = File.Exists(Path.Combine(GameDir, "index.html"))
                    ? "Could not check for updates. You can play the version you have."
                    : "Could not download the game: " + e.Message;
            }
            Say(message, -2);
            bool replaced = UpdateSelf();
            BeginInvoke((Action)delegate
            {
                // the new launcher takes over at once, unless the game is already being served from this one:
                // then it is in place for next time
                if (replaced && listener == null)
                {
                    Process.Start(new ProcessStartInfo(Installed, "--after " + Process.GetCurrentProcess().Id) { UseShellExecute = false, WorkingDirectory = Home });
                    Close();
                    return;
                }
                retry.Enabled = true;
                ready = File.Exists(Path.Combine(GameDir, "index.html"));
                UseBuiltInAddress();
                ShowAccount();
            });
        });
        work.IsBackground = true;
        work.Start();
    }

    static WebClient Web()
    {
        var web = new WebClient();
        web.Headers[HttpRequestHeader.UserAgent] = "TyraMMO-Launcher";
        return web;
    }

    // One at a time: the button in this window and the game can both ask.
    string Patch()
    {
        lock (patching) return Fetch();
    }

    string Fetch()
    {
        Say("Checking for updates...", -1);
        string latest;
        using (var web = Web())
        {
            web.Headers[HttpRequestHeader.Accept] = "application/vnd.github.sha";
            latest = web.DownloadString("https://api.github.com/repos/" + Repo + "/commits/main").Trim();
        }
        if (latest.Length != 40) throw new Exception("GitHub sent an unexpected answer.");
        string have = File.Exists(VersionFile) ? File.ReadAllText(VersionFile).Trim() : "";
        if (have == latest && File.Exists(Path.Combine(GameDir, "index.html"))) return "The game is up to date.";

        string zip = Path.Combine(Home, "download.zip"), fresh = Path.Combine(Home, "game.new"), old = Path.Combine(Home, "game.old");
        Download("https://codeload.github.com/" + Repo + "/zip/" + latest, zip);
        Say("Installing the update...", -1);
        Delete(fresh);
        Unpack(zip, fresh);
        if (!File.Exists(Path.Combine(fresh, "index.html"))) throw new Exception("The download is incomplete.");
        Delete(old);
        if (Directory.Exists(GameDir)) Directory.Move(GameDir, old);
        Directory.Move(fresh, GameDir);
        File.WriteAllText(VersionFile, latest);
        Delete(old);
        File.Delete(zip);
        return have == "" ? "The game is installed." : "Updated to the latest version. Refresh the game if it is open.";
    }

    void Download(string url, string file)
    {
        var request = (HttpWebRequest)WebRequest.Create(url);
        request.UserAgent = "TyraMMO-Launcher";
        using (var response = request.GetResponse())
        using (var from = response.GetResponseStream())
        using (var to = File.Create(file))
        {
            var buffer = new byte[65536];
            long done = 0, shown = -1;
            int n;
            while ((n = from.Read(buffer, 0, buffer.Length)) > 0)
            {
                to.Write(buffer, 0, n);
                done += n;
                long tenth = done / 104858;   // one step per 0.1 MB
                if (tenth == shown) continue;
                shown = tenth;
                Say("Downloading the game... " + (done / 1048576.0).ToString("0.0") + " MB",
                    response.ContentLength > 0 ? (int)(done * 100 / response.ContentLength) : -1);
            }
        }
    }

    // GitHub's zip has one folder at the top; its contents become the game folder.
    static void Unpack(string zip, string folder)
    {
        string root = Path.GetFullPath(folder) + Path.DirectorySeparatorChar;
        Directory.CreateDirectory(root);
        using (var archive = ZipFile.OpenRead(zip))
            foreach (var entry in archive.Entries)
            {
                int cut = entry.FullName.IndexOf('/');
                if (cut < 0 || entry.FullName.EndsWith("/")) continue;
                string target = Path.GetFullPath(Path.Combine(root, entry.FullName.Substring(cut + 1)));
                if (!target.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new Exception("Bad file in the download.");
                Directory.CreateDirectory(Path.GetDirectoryName(target));
                entry.ExtractToFile(target, true);
            }
    }

    static void Delete(string folder)
    {
        if (Directory.Exists(folder)) Directory.Delete(folder, true);
    }

    // The game in a window of its own, without tabs or an address bar: the "app" mode of Edge, which Windows comes with,
    // or of Chrome. It has a profile of its own, so extensions and other tabs stay out of it. False if neither is here.
    static bool OpenWindow(string address)
    {
        foreach (var name in new[] { "msedge.exe", "chrome.exe" })
        {
            string program = null;
            foreach (var hive in new[] { "HKEY_CURRENT_USER", "HKEY_LOCAL_MACHINE" })
                program = program ?? Microsoft.Win32.Registry.GetValue(hive + @"\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + name, "", null) as string;
            if (program == null || !File.Exists(program.Trim('"'))) continue;
            try
            {
                Process.Start(program.Trim('"'), "--app=" + address + " \"--user-data-dir=" + Path.Combine(Home, "window")
                    + "\" --start-maximized --no-first-run --no-default-browser-check --force_high_performance_gpu");
                return true;
            }
            catch (Exception) { }
        }
        return false;
    }

    // Serves the game's files (to this computer only) and opens the game.
    void Play()
    {
        if (listener == null)
        {
            var server = new HttpListener();
            server.Prefixes.Add(Address);
            try { server.Start(); }
            catch (HttpListenerException)
            {
                MessageBox.Show("Another program is using port 8766. Close the other game window and try again.", "Tyra MMO");
                return;
            }
            listener = server;
            var work = new Thread(Serve);
            work.IsBackground = true;
            work.Start();
        }
        bool window = true;
        if (string.IsNullOrEmpty(TestHome) && !(window = OpenWindow(Address + "?online"))) Process.Start(Address + "?online");
        status.Text = "The game is open in " + (window ? "its own window" : "your browser") + ". Keep this launcher open while you play.";
        if (window) WindowState = FormWindowState.Minimized;
    }

    static readonly Dictionary<string, string> Types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".css", "text/css" },
        { ".json", "application/json" }, { ".gltf", "model/gltf+json" }, { ".glb", "model/gltf-binary" },
        { ".bin", "application/octet-stream" }, { ".fbx", "application/octet-stream" }, { ".png", "image/png" },
        { ".jpg", "image/jpeg" }, { ".svg", "image/svg+xml" }, { ".ogg", "audio/ogg" }, { ".mp3", "audio/mpeg" }, { ".wav", "audio/wav" } };

    static void Send(HttpListenerResponse response, string type, byte[] bytes)
    {
        response.ContentType = type;
        response.Headers.Add("Cache-Control", "no-store");
        response.ContentLength64 = bytes.Length;
        response.OutputStream.Write(bytes, 0, bytes.Length);
    }

    void Serve()
    {
        while (listener.IsListening)
        {
            HttpListenerContext context = listener.GetContext();
            ThreadPool.QueueUserWorkItem(delegate
            {
                try
                {
                    string root = Path.GetFullPath(GameDir) + Path.DirectorySeparatorChar;
                    string wanted = Uri.UnescapeDataString(context.Request.Url.AbsolutePath).TrimStart('/');
                    if (wanted == "") wanted = "index.html";
                    string file = Path.GetFullPath(Path.Combine(root, wanted)), type;
                    var response = context.Response;
                    // the game asks for this when the server has moved on to a newer version; the header keeps
                    // other websites from asking (a browser will not send it across sites without our leave)
                    if (wanted == "update" && context.Request.HttpMethod == "POST" && context.Request.Headers["X-Tyra"] == "update")
                    {
                        Say(Patch(), -2);
                        UpdateSelf();     // used from the next start
                        Send(response, "text/plain", Encoding.UTF8.GetBytes("updated"));
                    }
                    // the game closes itself because the server is newer: come back up and fetch the new version
                    else if (wanted == "quit" && context.Request.HttpMethod == "POST" && context.Request.Headers["X-Tyra"] == "quit")
                    {
                        Send(response, "text/plain", Encoding.UTF8.GetBytes("closing"));
                        BeginInvoke((Action)delegate
                        {
                            WindowState = FormWindowState.Normal;
                            Activate();
                            Check();
                        });
                    }
                    else if (wanted == "session.json" && auth.Session != "")
                    {
                        // for the game this launcher opens; other websites are not allowed to read it
                        Send(response, "application/json", Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(new { server = ServerInUse, session = auth.Session })));
                    }
                    else if (file.StartsWith(root, StringComparison.OrdinalIgnoreCase) && Types.TryGetValue(Path.GetExtension(file), out type) && File.Exists(file))
                    {
                        byte[] bytes = File.ReadAllBytes(file);
                        Send(response, type, bytes);
                    }
                    else response.StatusCode = 404;
                    response.Close();
                }
                catch (Exception) { try { context.Response.Abort(); } catch (Exception) { } }
            });
        }
    }
}
