using System;
using System.Diagnostics;
using System.IO;

internal static class WindowsLauncher
{
    private static int Main()
    {
        string projectRoot = AppDomain.CurrentDomain.BaseDirectory;
        string script = Path.Combine(projectRoot, "scripts", "windows-launcher.mjs");
        try
        {
            if (!File.Exists(script))
            {
                throw new InvalidOperationException("Coloque o FLG Select.exe ao lado de package.json.");
            }

            Console.CancelKeyPress += (sender, args) => { args.Cancel = true; };
            var start = new ProcessStartInfo("node.exe", "\"" + script + "\"");
            start.WorkingDirectory = projectRoot;
            start.UseShellExecute = false;
            using (Process launcher = Process.Start(start))
            {
                launcher.WaitForExit();
                if (launcher.ExitCode == 0) return 0;
            }
        }
        catch (Exception error)
        {
            Console.Error.WriteLine(error.Message);
            Console.Error.WriteLine("Confira se o Node.js 20.9 ou superior está instalado.");
        }

        if (!Console.IsInputRedirected)
        {
            Console.WriteLine("Pressione Enter para fechar.");
            Console.ReadLine();
        }
        return 1;
    }
}
