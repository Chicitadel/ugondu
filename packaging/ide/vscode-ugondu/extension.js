/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : VS Code & OpenVSX Thin-Client Extension Bridge (CH-19)
 * File           : packaging/ide/vscode-ugondu/extension.js
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor / Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Classification : ENTERPRISE | PUBLIC
 * Governance     : Corporate Policy Governed · Thin-Client Exclusivity Law
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/
'use strict';

const { execFile } = require('node:child_process');
const vscode = require('vscode');

function runThinClient(outputChannel, args) {
  const cfg = vscode.workspace.getConfiguration('ugondu');
  const bin = cfg.get('binaryPath', 'ugondu');
  const folders = vscode.workspace.workspaceFolders;
  const cwd = folders && folders.length > 0 ? folders[0].uri.fsPath : process.cwd();

  outputChannel.show(true);
  outputChannel.appendLine(`> ${bin} ${args.join(' ')}`);

  execFile(
    bin,
    args,
    {
      cwd,
      timeout: 30000,
      env: { ...process.env, UGONDU_NON_INTERACTIVE: '1' }
    },
    (err, stdout, stderr) => {
      if (stdout) outputChannel.appendLine(stdout.trim());
      if (stderr) outputChannel.appendLine(stderr.trim());
      if (err) {
        vscode.window.showErrorMessage(`Ugondu CLI exited with code ${err.code || 1}. Inspect Ugondu Output panel.`);
      }
    }
  );
}

function activate(context) {
  const channel = vscode.window.createOutputChannel('Ugondu');

  context.subscriptions.push(
    channel,
    vscode.commands.registerCommand('ugondu.doctor', () => {
      runThinClient(channel, ['doctor', '--non-interactive', '--json']);
    }),
    vscode.commands.registerCommand('ugondu.accessDiagnose', () => {
      const target = vscode.workspace.getConfiguration('ugondu').get('defaultTarget', 'staging');
      runThinClient(channel, ['access', 'diagnose', '--target', target, '--non-interactive', '--json']);
    }),
    vscode.commands.registerCommand('ugondu.planPreview', () => {
      const target = vscode.workspace.getConfiguration('ugondu').get('defaultTarget', 'staging');
      runThinClient(channel, ['plan', '--target', target, '--non-interactive', '--json']);
    }),
    vscode.commands.registerCommand('ugondu.openManual', () => {
      vscode.env.openExternal(vscode.Uri.parse('https://support.airroofers.eu/docs/ugondu/'));
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
