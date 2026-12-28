# Alice reads her own invoice
GET http://api:8000/invoices/1
Authorization: Bearer alice-token
HTTP 200

# Alice asks for Bob's invoice: she must not get it
GET http://api:8000/invoices/2
Authorization: Bearer alice-token
HTTP 404
