# Postman testing sequence

Create a Postman environment with `baseUrl = http://localhost:5000`. Set `token`, `adminToken`, `registrationId`, `farmId`, `schemeId` and `analysisId` as you go. For protected requests use **Authorization > Bearer Token** with `{{token}}`. Send JSON bodies as **raw > JSON**.

This sequence uses real Twilio and your running AI service.

## Health and auth

**1.** `GET {{baseUrl}}/health/live` → 200

**2.** `GET {{baseUrl}}/health/ready` → 200, or 503 if a dependency is down

**3.** `POST {{baseUrl}}/api/auth/register` → 202
```json
{ "name": "Asha Patil", "email": "asha@example.com", "mobile": "+919876543210" }
```
Post-response script: `pm.environment.set("registrationId", pm.response.json().data.registrationId);`

**4.** `POST {{baseUrl}}/api/auth/otp/verify` → 201 (use the code from the SMS)
```json
{ "mobile": "+919876543210", "code": "123456", "registrationId": "{{registrationId}}" }
```
Post-response script: `pm.environment.set("token", pm.response.json().data.token);`

**5.** Send request 4 again → 401 (replay)

**6.** `GET {{baseUrl}}/api/auth/me` → 200

## Farms

**7.** `POST {{baseUrl}}/api/farms` → 201
```json
{ "farmerName": "Asha Patil", "district": "Nashik", "state": "Maharashtra", "crops": ["Tomato", "Onion"], "language": "Marathi" }
```
Post-response script: `pm.environment.set("farmId", pm.response.json().data.farm._id);`

**8.** `GET {{baseUrl}}/api/farms` → 200

**9.** `GET {{baseUrl}}/api/farms/{{farmId}}` → 200

**10.** `GET {{baseUrl}}/api/farms/abc` → 400

**11.** `PATCH {{baseUrl}}/api/farms/{{farmId}}` → 200
```json
{ "landArea": 3, "landAreaUnit": "acre", "irrigationType": "drip" }
```

**12.** Same URL, body `{}` → 400. Body `{ "ownerId": "000000000000000000000000" }` → 400

## Advisory

**13.** `POST {{baseUrl}}/api/farms/{{farmId}}/advisory` → 200 (503 with the AI service stopped)
```json
{ "crop": "Tomato", "growthStage": "Flowering", "question": "How often should I water the crop?", "language": "Marathi" }
```

**14.** Same request with `"crop": "Rice"` → 422

## Schemes

**15.** Run `npm run make-admin -- +919876543210`, wait 60 seconds, then `POST /api/auth/otp/request` with `{ "mobile": "+919876543210" }` → 202, and `POST /api/auth/otp/verify` with mobile and code → 200. Save the token as `adminToken` and as `token` (the old token is now invalid).

**16.** `POST {{baseUrl}}/api/admin/schemes` with `{{adminToken}}` → 201. This data is fictional.
```json
{
  "name": "[FICTIONAL] Postman Demo Scheme",
  "description": "Test data only",
  "region": { "scope": "state", "state": "Maharashtra" },
  "officialSourceUrl": "https://example.invalid/demo",
  "lastVerifiedDate": "2026-12-01",
  "isFictional": true,
  "eligibilityRules": [
    { "id": "area", "field": "landAreaHectares", "operator": "lte", "value": 2, "description": "Up to 2 hectares (fictional)" },
    { "id": "soil", "field": "soilType", "operator": "in", "value": ["black"], "description": "Black soil (fictional)" }
  ]
}
```
Post-response script: `pm.environment.set("schemeId", pm.response.json().data.scheme._id);`

**17.** `GET {{baseUrl}}/api/schemes` → 200, then `GET {{baseUrl}}/api/schemes/{{schemeId}}` → 200

**18.** `POST {{baseUrl}}/api/farms/{{farmId}}/schemes/check` with `{ "schemeId": "{{schemeId}}" }` → 200, `needs_information` (soilType missing). PATCH the farm with `{ "soilType": "black" }` and repeat → `eligible`.

**19.** `PATCH {{baseUrl}}/api/admin/schemes/{{schemeId}}` with `{ "description": "Updated" }` → 200

**20.** `POST {{baseUrl}}/api/admin/schemes/{{schemeId}}/deactivate` → 200

## Uploads (Body > form-data)

**21.** `POST {{baseUrl}}/api/farms/{{farmId}}/leaf-analysis`, `image` (File), `crop` = `Tomato` → 503 when unconfigured; 201 when configured; a renamed text file gives 415

**22.** `GET {{baseUrl}}/api/farms/{{farmId}}/leaf-analyses` → 200. Set `analysisId` from a result, then `GET .../leaf-analyses/{{analysisId}}` → 200

**23.** `POST {{baseUrl}}/api/farms/{{farmId}}/voice-advisory`, `audio` (File), `crop` = `Tomato`, `growthStage` = `Flowering` → 503 when unconfigured; 200 when configured

PowerShell equivalent for uploads:

```powershell
curl.exe -X POST "http://localhost:5000/api/farms/$farmId/leaf-analysis" -H "Authorization: Bearer $token" -F "crop=Tomato" -F "image=@C:\path\leaf.jpg;type=image/jpeg"
```

## Cleanup

**24.** `DELETE {{baseUrl}}/api/farms/{{farmId}}` → 200, then `GET` the same farm → 404

**25.** `POST {{baseUrl}}/api/auth/logout` → 200

**26.** `GET {{baseUrl}}/api/auth/me` → 401
