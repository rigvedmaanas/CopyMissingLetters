const { app, BrowserWindow, globalShortcut, Menu, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process'); // Add this at the top


let mainWindow;

// Hide from Dock/Cmd-Tab on macOS immediately
if (process.platform === 'darwin') {
    app.dock.hide();
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 600, // Increased slightly for better spacing
        height: 100,
        frame: false,
        transparent: true, // Required for vibrancy
        opacity: 0,
        alwaysOnTop: true,
        resizable: false,
        show: false,
        skipTaskbar: true,
        type: 'panel',
        vibrancy: 'hud', // Options: 'sidebar', 'menu', 'hud', 'window'
        visualEffectState: 'active',
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    // Positions the window at the top center
    mainWindow.center();
    const pos = mainWindow.getPosition();
    mainWindow.setPosition(pos[0], 20);

    mainWindow.loadFile('toolbar.html');

    // Restore Copy/Paste system shortcuts
    const template = [{
        label: "Edit",
        submenu: [
            { label: "Copy", accelerator: "CmdOrCtrl+C", selector: "copy:" },
            { label: "Paste", accelerator: "CmdOrCtrl+V", selector: "paste:" }
        ]
    }];

    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
    const fadeIn = () => {
        mainWindow.webContents.send('animate-in'); // Tell HTML to grow
        mainWindow.show();
        let opacity = 0;
        const timer = setInterval(() => {
            if (opacity >= 1) {
                clearInterval(timer);
            }
            mainWindow.setOpacity(opacity);
            opacity += 0.2; // Faster fade for snappiness
        }, 10);
    };

    const fadeOut = (callback) => {
        mainWindow.webContents.send('animate-out'); // Tell HTML to shrink
        let opacity = 1;
        const timer = setInterval(() => {
            if (opacity <= 0) {
                clearInterval(timer);
                if (process.platform === 'darwin') {
                    app.hide();
                } else {
                    mainWindow.hide();
                }
                if (callback) callback();
            }
            mainWindow.setOpacity(opacity);
            opacity -= 0.2;
        }, 10);
    };


    // Add this inside the createWindow function in main.js
    mainWindow.on('blur', () => {
        if (process.platform === 'darwin') {
            //app.hide();
            fadeOut();
        } else {
            //mainWindow.hide();
            fadeOut();
        }
    });
    // Shortcut: Cmd + F6 to show/focus
    globalShortcut.register('Command+`', () => {
        if (mainWindow.isVisible() && mainWindow.isFocused()) {
            //app.hide(); // Toggle off
            fadeOut();
        } else {
            fadeIn();
            //mainWindow.show();
            //mainWindow.focus();
        }
    });
    // Add this inside your createWindow function in main.js
    ipcMain.on('save-config', (event, newConfig) => {
        const configPath = path.join(__dirname, 'config.json');
        fs.writeFileSync(configPath, JSON.stringify(newConfig, null, 2));
        // Optional: provide feedback that it saved
        console.log('Config updated locally');
    });
    // Communication to hide and return focus
    // Inside your ipcMain.on('return-focus', ...) block:
    ipcMain.on('return-focus', (event, shouldPaste) => {
        if (process.platform === 'darwin') {
            //app.hide();
            fadeOut();

            // If we want to paste, wait 100ms for focus to return to the old app, then trigger Cmd+V
            if (shouldPaste) {
                setTimeout(() => {
                    const appleScript = 'tell application "System Events" to keystroke "v" using command down';
                    exec(`osascript -e '${appleScript}'`);
                }, 150); // Small buffer to ensure focus has switched back
            }
        } else {
            mainWindow.hide();
        }
    });
    // Add this inside your createWindow function:
    // Inside your existing ipcMain.on('request-config', ...)
    ipcMain.on('request-config', (event) => {
        const configPath = path.join(__dirname, 'config.json');
        if (fs.existsSync(configPath)) {
            const config = JSON.parse(fs.readFileSync(configPath));
            // Send the whole config object now
            event.reply('init-config', config);
        }
    });
}

app.whenReady().then(createWindow);
app.on('will-quit', () => globalShortcut.unregisterAll());