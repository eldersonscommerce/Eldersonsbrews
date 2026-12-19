UPDATE eldersons.shipping_pins
SET fee_paise = CASE WHEN postal_code LIKE '403%' THEN 0 ELSE 35000 END;
