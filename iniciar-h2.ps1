# Inicia Librería Mariale en modo respaldo H2 (si MySQL no está encendido)
$env:JAVA_HOME = "C:\Users\frank\.jdks\ms-21.0.11"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

$jarPath = Join-Path $PSScriptRoot "target\libreria-mariale-1.0.0.jar"
Write-Host "Iniciando Librería Mariale (perfil H2) en http://localhost:8080 ..." -ForegroundColor Cyan
Write-Host "Credenciales de app -> Propietaria: beatriz / admin | Empleado: empleado / ventas" -ForegroundColor Green

if (Test-Path $jarPath) {
    & "$env:JAVA_HOME\bin\java.exe" -jar $jarPath --spring.profiles.active=h2
} else {
    $mvn = "C:\Users\frank\.m2\wrapper\dists\apache-maven-3.9.15-bin\4rlcemksed9vjmkvgss0jpc4po\apache-maven-3.9.15\bin\mvn.cmd"
    & $mvn spring-boot:run "-Dspring-boot.run.profiles=h2"
}
