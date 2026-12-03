# Gemini API key in OCI Vault

AGNI can use the Gemini key stored in OCI Vault without placing the value in a
repository, deployment archive, browser, or chat. On the Oracle Compute VM, the
server reads the current secret version with OCI Instance Principal
authentication and keeps it in process memory for up to one minute. The normal
`GEMINI_API_KEY` / `GOOGLE_API_KEY` environment path remains available for
development and non-OCI deployments.

## Runtime configuration

Set this server-only environment variable for the AGNI systemd service:

```text
OCI_GEMINI_SECRET_OCID=<GEMINI_API_KEY secret OCID>
```

Do not set the API key value in the environment when using Vault. The secret
value is decoded only in the server process and is never returned by an AGNI
route. Restart AGNI after setting the OCID.

## Least-privilege OCI access

The AGNI Compute instance must use Instance Principal authentication. In the
OCI tenancy, create a dynamic group whose matching rule identifies only the
AGNI instance OCID, then create this policy in the root compartment (the
vault is in `codesbyfebin (root)`):

```text
Allow dynamic-group Default/AGNI-VM-Secret-Reader to read secret-bundles in tenancy where target.secret.id = 'ocid1.vaultsecret.oc1.ap-hyderabad-1.amaaaaaa4xt7rzaa4umyoo65kfssktvy5fhjjyxaghdc66apd6lxmqcrzbea'
```

The policy permits retrieval of only this secret bundle. Do not grant
`manage secret-family`, `manage all-resources`, or access to all secrets.

## Verification

After deploying, make one authenticated tutor request. If the instance
principal or policy is missing, the server returns its normal AI fallback
error; logs should be checked for OCI authorization errors, but must never log
the returned secret content. Rotate the OCI secret by creating a new current
version; the server picks it up within one minute without exposing the value.
