$ErrorActionPreference = 'Stop'

$appRoot = $PSScriptRoot
$venvPython = Join-Path $appRoot '.venv\Scripts\python.exe'
$requirements = Join-Path $appRoot 'requirements.txt'
$modelCheck = "import sys; from pathlib import Path; sys.path.insert(0, str(Path.cwd())); from eeg_pipeline import TrainedModel; m=TrainedModel(Path('soft_voting_stress_model.pkl'), Path('soft_voting_model_metadata.json'), Path('eeg_config.json')); print('Loaded', m.metadata['model_algorithm'], 'with', len(m.feature_names), 'features')"

Push-Location $appRoot
try {
    if (-not (Test-Path -LiteralPath $venvPython)) {
        Write-Host 'Creating EEGRT Python 3.10 environment...'
        & py -3.10 -m venv .venv
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the EEGRT virtual environment. Confirm Python 3.10 is installed (`py -0p`).' }
    }

    Write-Host 'Installing EEGRT pinned requirements...'
    & $venvPython -m pip install -r $requirements
    if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed. Review pip output above.' }

    Write-Host 'Verifying Python, ensemble dependencies, and the saved default model...'
    & $venvPython -c $modelCheck
    if ($LASTEXITCODE -ne 0) { throw 'Model preflight failed. The live app will not predict until this succeeds.' }

    Write-Host 'EEGRT model environment is ready. Restart the Electron app.' -ForegroundColor Green
}
finally {
    Pop-Location
}
