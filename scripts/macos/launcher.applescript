on launcherCommand(appPath)
    set repoPath to do shell script "/usr/bin/plutil -extract DagileRepo raw -o - " & quoted form of (appPath & "/Contents/Info.plist")
    set scriptPath to repoPath & "/scripts/macos/desktop.sh"
    try
        do shell script "test -f " & quoted form of scriptPath
    on error number 1
        error "Dagile klasörüne erişilemiyor. Masaüstü erişimini kontrol et. Klasörü taşıdıysan kısayolu yeni konumdan yeniden kur."
    end try
    return "/bin/bash " & quoted form of scriptPath
end launcherCommand

on run
    try
        set commandLine to launcherCommand(POSIX path of (path to me))
        display notification "Docker ve ajanda kontrol ediliyor…" with title "Dagile"
        set resultText to do shell script commandLine & " launch"
        if resultText is "running" then
            activate
            set choice to button returned of (display dialog "Dagile çalışıyor. Ne yapmak istersin?" with title "Dagile" buttons {"Servisleri Durdur", "Vazgeç", "Ajandayı Aç"} default button "Ajandayı Aç" cancel button "Vazgeç")
            if choice is "Servisleri Durdur" then
                do shell script commandLine & " stop"
                display notification "Dagile servisleri durduruldu." with title "Dagile"
                return
            end if
            set resultText to do shell script commandLine & " open"
        end if
        do shell script "/usr/bin/open " & quoted form of resultText
    on error messageText number errorNumber
        if errorNumber is -128 then return
        activate
        display alert "Dagile" message messageText as warning
    end try
end run
