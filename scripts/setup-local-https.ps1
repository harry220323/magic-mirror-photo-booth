param(
  [Parameter(Mandatory = $true)]
  [string]$IpAddress
)

$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$httpsDirectory = Join-Path $projectRoot '.local-https'
$publicDirectory = Join-Path $projectRoot 'public'
$address = [System.Net.IPAddress]::Parse($IpAddress)

New-Item -ItemType Directory -Force -Path $httpsDirectory | Out-Null

$now = [System.DateTimeOffset]::Now
$rootRsa = [System.Security.Cryptography.RSA]::Create(2048)
$rootRequest = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
  'CN=Character Photo Booth Local Development CA',
  $rootRsa,
  [System.Security.Cryptography.HashAlgorithmName]::SHA256
)
$rootRequest.CertificateExtensions.Add(
  [System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($true, $true, 1, $true)
)
$rootUsage = [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]::KeyCertSign -bor
  [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]::CrlSign
$rootRequest.CertificateExtensions.Add(
  [System.Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new($rootUsage, $true)
)
$rootRequest.CertificateExtensions.Add(
  [System.Security.Cryptography.X509Certificates.X509SubjectKeyIdentifierExtension]::new($rootRequest.PublicKey, $false)
)
$random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rootSerialNumber = New-Object byte[] 16
$random.GetBytes($rootSerialNumber)
$signaturePadding = [System.Security.Cryptography.RSASignaturePadding]::Pkcs1
$rootSignatureGenerator = [System.Security.Cryptography.X509Certificates.X509SignatureGenerator]::CreateForRSA($rootRsa, $signaturePadding)
$rootCertificatePublic = $rootRequest.Create(
  $rootRequest.SubjectName,
  $rootSignatureGenerator,
  $now.AddMinutes(-5),
  $now.AddYears(5),
  $rootSerialNumber
)
$rootCertificate = $rootCertificatePublic

$leafRsa = [System.Security.Cryptography.RSA]::Create(2048)
$leafRequest = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
  "CN=$IpAddress",
  $leafRsa,
  [System.Security.Cryptography.HashAlgorithmName]::SHA256
)
$leafRequest.CertificateExtensions.Add(
  [System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false, $false, 0, $true)
)
$leafUsage = [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]::DigitalSignature -bor
  [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags]::KeyEncipherment
$leafRequest.CertificateExtensions.Add(
  [System.Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new($leafUsage, $true)
)
$serverAuth = [System.Security.Cryptography.OidCollection]::new()
[void]$serverAuth.Add([System.Security.Cryptography.Oid]::new('1.3.6.1.5.5.7.3.1'))
$leafRequest.CertificateExtensions.Add(
  [System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($serverAuth, $false)
)
$subjectAlternativeNames = [System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
$subjectAlternativeNames.AddIpAddress($address)
$subjectAlternativeNames.AddDnsName('localhost')
$leafRequest.CertificateExtensions.Add($subjectAlternativeNames.Build())
$leafRequest.CertificateExtensions.Add(
  [System.Security.Cryptography.X509Certificates.X509SubjectKeyIdentifierExtension]::new($leafRequest.PublicKey, $false)
)

$serialNumber = New-Object byte[] 16
$random.GetBytes($serialNumber)
$leafCertificate = $leafRequest.Create(
  $rootCertificate.SubjectName,
  $rootSignatureGenerator,
  $now.AddMinutes(-5),
  $now.AddYears(1),
  $serialNumber
)
$leafCertificateWithKey = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::CopyWithPrivateKey(
  $leafCertificate,
  $leafRsa
)

$passwordBytes = New-Object byte[] 32
$random.GetBytes($passwordBytes)
$password = [System.Convert]::ToBase64String($passwordBytes)
$passwordFile = Join-Path $httpsDirectory 'pfx-password.txt'
$passwordEncoding = [System.Text.UTF8Encoding]::new($false)
[System.IO.File]::WriteAllBytes($passwordFile, $passwordEncoding.GetBytes($password))

$pfxFile = Join-Path $httpsDirectory 'server.pfx'
[System.IO.File]::WriteAllBytes(
  $pfxFile,
  $leafCertificateWithKey.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $password)
)

$rootCertificateBytes = $rootCertificate.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Cert)
[System.IO.File]::WriteAllBytes((Join-Path $httpsDirectory 'local-ca.cer'), $rootCertificateBytes)
[System.IO.File]::WriteAllBytes((Join-Path $publicDirectory 'local-camera-ca.cer'), $rootCertificateBytes)

$random.Dispose()
$leafCertificateWithKey.Dispose()
$leafCertificate.Dispose()
$leafRsa.Dispose()
$rootCertificate.Dispose()
$rootRsa.Dispose()

Write-Output "로컬 HTTPS 인증서를 만들었습니다: $IpAddress"
Write-Output "인증서 다운로드: http://$($IpAddress):5174/local-camera-ca.cer"
Write-Output "HTTPS 앱 주소: https://$($IpAddress):5175/"

