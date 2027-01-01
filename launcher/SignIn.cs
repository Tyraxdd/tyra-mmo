// The launcher's account: register or sign in on the game server, and stay signed in.
// Only the session is kept on this computer, never the password.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Net.WebSockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

class Auth
{
    public string Server = "", Email = "", Session = "", Key = "", KeyServer = "";
}

partial class Launcher
{
    Auth auth = new Auth();
    bool ready;   // the game is on this computer
    readonly Panel fields = new Panel();
    readonly Panel signedIn = new Panel();
    readonly Label who = new Label();
    readonly Label problem = new Label();
    readonly TextBox server = new TextBox(), email = new TextBox(), password = new TextBox(), invite = new TextBox();
    readonly Button login = new Button(), register = new Button(), logout = new Button();

    static string AuthFile { get { return Path.Combine(Home, "account.json"); } }

    // server.json in the game's files names the server, so nobody has to type it. It arrives with the updates.
    string builtIn = "";
    string ServerInUse { get { return builtIn != "" ? builtIn : auth.Server; } }

    void UseBuiltInAddress()
    {
        string found = "";
        try
        {
            var file = new JavaScriptSerializer().Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(GameDir, "server.json")));
            found = file["address"].Trim();
        }
        catch (Exception) { }   // no file: ask for the address
        if (found != "" && builtIn == "")
        {
            fields.Controls[0].Visible = server.Visible = false;
            foreach (Control c in fields.Controls) c.Top -= 22;
        }
        else if (found == "" && builtIn != "")
        {
            fields.Controls[0].Visible = server.Visible = true;
            foreach (Control c in fields.Controls) c.Top += 22;
        }
        builtIn = found;
    }

    void AddSignIn()
    {
        try { auth = new JavaScriptSerializer().Deserialize<Auth>(File.ReadAllText(AuthFile)) ?? auth; } catch (Exception) { }
        fields.Bounds = signedIn.Bounds = new Rectangle(0, 128, 420, 230);
        string[] labels = { "Server address", "Email", "Password", "Invite code (new accounts only)" };
        TextBox[] boxes = { server, email, password, invite };
        for (int i = 0; i < boxes.Length; i++)
        {
            fields.Controls.Add(new Label { Text = labels[i], Bounds = new Rectangle(60, i * 44, 300, 18), Font = new Font("Segoe UI", 9) });
            boxes[i].Bounds = new Rectangle(60, i * 44 + 18, 300, 24);
            boxes[i].MaxLength = i == 0 ? 80 : i == 3 ? 32 : 64;
            fields.Controls.Add(boxes[i]);
        }
        password.UseSystemPasswordChar = true;
        server.Text = auth.Server;
        email.Text = auth.Email;
        Style(login, "Sign in", new Rectangle(60, 180, 140, 30));
        Style(register, "Create account", new Rectangle(220, 180, 140, 30));
        login.Click += delegate { SignIn("login"); };
        register.Click += delegate { SignIn("register"); };
        fields.Controls.AddRange(new Control[] { login, register });

        who.Bounds = new Rectangle(20, 50, 380, 50);
        who.TextAlign = ContentAlignment.MiddleCenter;
        Style(logout, "Sign out", new Rectangle(150, 110, 120, 30));
        logout.Click += delegate { SignOut(); };
        signedIn.Controls.AddRange(new Control[] { who, logout });

        problem.Bounds = new Rectangle(20, 342, 380, 22);
        problem.TextAlign = ContentAlignment.MiddleCenter;
        problem.ForeColor = Color.FromArgb(255, 179, 164);
        problem.Font = new Font("Segoe UI", 9);
        Controls.AddRange(new Control[] { problem, fields, signedIn });
        AcceptButton = login;
        UseBuiltInAddress();
        ShowAccount();
    }

    void ShowAccount()
    {
        bool signed = auth.Session != "";
        fields.Visible = !signed;
        signedIn.Visible = signed;
        who.Text = "Signed in as " + auth.Email + (builtIn != "" ? "" : "\nServer: " + auth.Server);
        play.Enabled = signed && ready;
    }

    void Remember()
    {
        File.WriteAllText(AuthFile, new JavaScriptSerializer().Serialize(auth));
    }

    // "host", "host:port" or "ws://host" all mean the same server
    static Uri ServerAddress(string text)
    {
        string host = Regex.Replace(Regex.Replace(text.Trim(), @"^\w+://", ""), "/.*$", "");
        if (host == "") throw new Exception("Type the server address you were given.");
        if (!Regex.IsMatch(host, @":\d+$")) host += ":8777";
        return new Uri("ws://" + host);
    }

    static void Say(ClientWebSocket socket, object message, CancellationToken limit)
    {
        var bytes = Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(message));
        socket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, limit).Wait();
    }

    static Dictionary<string, object> Hear(ClientWebSocket socket, CancellationToken limit)
    {
        var all = new MemoryStream();
        var buffer = new byte[4096];
        while (true)
        {
            var got = socket.ReceiveAsync(new ArraySegment<byte>(buffer), limit);
            got.Wait();
            if (got.Result.MessageType == WebSocketMessageType.Close || all.Length > 65536) throw new Exception("The server closed the connection.");
            all.Write(buffer, 0, got.Result.Count);
            if (got.Result.EndOfMessage) break;
        }
        return new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(all.ToArray()));
    }

    static byte[] FromBase64Url(string text)
    {
        text = text.Replace('-', '+').Replace('_', '/');
        return Convert.FromBase64String(text.PadRight((text.Length + 3) / 4 * 4, '='));
    }

    void SignIn(string kind)
    {
        string address = builtIn != "" ? builtIn : server.Text.Trim(), mail = email.Text.Trim(), secret = password.Text, code = invite.Text.Trim();
        if (mail == "" || secret == "") { problem.Text = "Type your email and a password."; return; }
        // the remembered key belongs to "the built-in server" even when its address changes
        string pin = builtIn != "" ? "default" : address.ToLowerInvariant();
        login.Enabled = register.Enabled = false;
        problem.Text = "Connecting...";
        var work = new Thread(delegate()
        {
            string wrong = null, session = "", key = "";
            try
            {
                using (var socket = new ClientWebSocket())
                using (var timer = new CancellationTokenSource(10000))
                {
                    socket.ConnectAsync(ServerAddress(address), timer.Token).Wait();
                    Say(socket, new { t = "key" }, timer.Token);
                    var answer = Hear(socket, timer.Token);
                    key = (string)answer["n"];
                    if (auth.Key != "" && auth.KeyServer == pin && auth.Key != key && !Agreed())
                        throw new Exception("Sign-in cancelled.");
                    // the password leaves this computer encrypted with the server's key
                    byte[] sealed_;
                    using (var rsa = new RSACryptoServiceProvider())
                    {
                        rsa.PersistKeyInCsp = false;
                        rsa.ImportParameters(new RSAParameters { Modulus = FromBase64Url(key), Exponent = FromBase64Url((string)answer["e"]) });
                        var plain = new JavaScriptSerializer().Serialize(new { email = mail, password = secret, invite = code });
                        sealed_ = rsa.Encrypt(Encoding.UTF8.GetBytes(plain), true);
                    }
                    Say(socket, new { t = kind, secret = Convert.ToBase64String(sealed_) }, timer.Token);
                    answer = Hear(socket, timer.Token);
                    if ((string)answer["t"] == "session") session = (string)answer["session"];
                    else wrong = answer.ContainsKey("why") ? (string)answer["why"] : "The server did not accept that.";
                }
            }
            catch (AggregateException) { wrong = "No answer. Is the server running, and is the address right?"; }
            catch (Exception e) { wrong = e.Message; }
            BeginInvoke((Action)delegate
            {
                login.Enabled = register.Enabled = true;
                problem.Text = wrong ?? "";
                if (wrong != null) return;
                auth = new Auth { Server = address, Email = mail, Session = session, Key = key, KeyServer = pin };
                Remember();
                password.Text = invite.Text = "";
                ShowAccount();
            });
        });
        work.IsBackground = true;
        work.Start();
    }

    bool Agreed()
    {
        return (bool)Invoke((Func<bool>)delegate
        {
            return MessageBox.Show("This server's identity has changed since you last signed in. Go on only if its owner says they set it up again.",
                "Tyra MMO", MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) == DialogResult.Yes;
        });
    }

    // Forget the session here, and tell the server to drop it if it can be reached.
    void SignOut()
    {
        string address = ServerInUse, session = auth.Session;
        auth.Session = "";
        Remember();
        ShowAccount();
        ThreadPool.QueueUserWorkItem(delegate
        {
            try
            {
                using (var socket = new ClientWebSocket())
                using (var timer = new CancellationTokenSource(5000))
                {
                    socket.ConnectAsync(ServerAddress(address), timer.Token).Wait();
                    Say(socket, new { t = "logout", session = session }, timer.Token);
                }
            }
            catch (Exception) { }
        });
    }
}
