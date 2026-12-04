# Inicia Librería Mariale conectado a MySQL 8 (localhost:3306/libreria_mariale)
param(
    [string]$DbUser = "root",
    [string]$DbPassword = "1234"
)

$env:JAVA_HOME = "C:\Users\frank\.jdks\ms-21.0.11"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
$env:DB_USERNAME = $DbUser
$env:DB_PASSWORD = $DbPassword

$jarPath = Join-Path $PSScriptRoot "target\libreria-mariale-1.0.0.jar"
Write-Host "Iniciando Librería Mariale con MySQL 8 en http://localhost:8080 ..." -ForegroundColor Cyan
Write-Host "Credenciales de app -> Propietaria: beatriz / admin | Empleado: empleado / ventas" -ForegroundColor Green

if (Test-Path $jarPath) {
    & "$env:JAVA_HOME\bin\java.exe" -jar $jarPath
} else {
    $mvn = "C:\Users\frank\.m2\wrapper\dists\apache-maven-3.9.15-bin\4rlcemksed9vjmkvgss0jpc4po\apache-maven-3.9.15\bin\mvn.cmd"
    & $mvn spring-boot:run
}
