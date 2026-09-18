# Протоколы интеграции оборудования

## 1. Спецификация HTTP/REST интерфейса телеметрии

Входящая точка приёма телеметрии:

```http
POST /api/v1/iot/telemetry
Content-Type: application/json
X-Device-Token: <ВАШ_32_БАЙТНЫЙ_ТОКЕН>
```

### Пример тела запроса:

```json
{
  "readings": {
    "dryMaterialMass": 12500,
    "initialMoisture": 15.0,
    "finalMoisture": 5.0,
    "inletTemp": 25.0
  }
}
```

## 2. Примеры отправки телеметрии

### Python (библиотека requests):

```python
import requests

url = "https://heatbalance.ru/api/v1/iot/telemetry"
headers = {
    "X-Device-Token": "7f9a2b8c4d1e0f3a6b5c7d8e9f0a1b2c",
    "Content-Type": "application/json"
}
payload = {
    "readings": {
        "dryMaterialMass": 12500,
        "initialMoisture": 15.0
    }
}

response = requests.post(url, json=payload, headers=headers)
print("Статус:", response.status_code)
```

### cURL:

```bash
curl -X POST "https://heatbalance.ru/api/v1/iot/telemetry" \
  -H "X-Device-Token: 7f9a2b8c4d1e0f3a6b5c7d8e9f0a1b2c" \
  -H "Content-Type: application/json" \
  -d '{"readings": {"dryMaterialMass": 12500, "initialMoisture": 15.0}}'
```
