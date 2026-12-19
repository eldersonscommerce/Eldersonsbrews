CREATE TABLE eldersons.store_locations (
    id TEXT PRIMARY KEY,
    position BIGINT GENERATED ALWAYS AS IDENTITY,
    name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 160),
    hyperlink TEXT NOT NULL CHECK (hyperlink ~ '^https?://'),
    region TEXT NOT NULL CHECK (region IN ('northGoa', 'southGoa')),
    area TEXT
);

INSERT INTO eldersons.store_locations (id, name, hyperlink, region, area) VALUES
    ('ng-1', 'Eldersons™ Flagship Pantry', 'https://www.google.com/maps/search/?api=1&query=18th%20June%20Road%2C%20Near%20Municipal%20Garden%2C%20Panjim%2C%20North%20Goa%20403001', 'northGoa', 'Panjim'),
    ('ng-2', 'Assagao Craft Corner', 'https://www.google.com/maps/search/?api=1&query=Bairo%20Alto%2C%20Mapusa%E2%80%93Anjuna%20Road%2C%20Assagao%2C%20North%20Goa%20403507', 'northGoa', 'Assagao'),
    ('ng-3', 'Mapusa Fresh Mart', 'https://www.google.com/maps/search/?api=1&query=Shop%204%2C%20Municipal%20Market%20Complex%2C%20Mapusa%2C%20North%20Goa%20403507', 'northGoa', 'Mapusa'),
    ('ng-4', 'Calangute Beach Provisions', 'https://www.google.com/maps/search/?api=1&query=Holiday%20Street%2C%20Gauravaddo%2C%20Calangute%2C%20North%20Goa%20403516', 'northGoa', 'Calangute'),
    ('sg-1', 'Margao Heritage Grocers', 'https://www.google.com/maps/search/?api=1&query=Abade%20Faria%20Road%2C%20Comba%2C%20Margao%2C%20South%20Goa%20403601', 'southGoa', 'Margao'),
    ('sg-2', 'Vasco Harbour Beverages', 'https://www.google.com/maps/search/?api=1&query=Swatantra%20Path%2C%20Near%20Pilot%20Point%2C%20Vasco%2C%20South%20Goa%20403802', 'southGoa', 'Vasco da Gama'),
    ('sg-3', 'Colva Coast General Store', 'https://www.google.com/maps/search/?api=1&query=Colva%20Beach%20Road%2C%204th%20Ward%2C%20Colva%2C%20South%20Goa%20403708', 'southGoa', 'Colva'),
    ('sg-4', 'Palolem Sun & Soda', 'https://www.google.com/maps/search/?api=1&query=Palolem%20Beach%20Road%2C%20Canacona%2C%20South%20Goa%20403702', 'southGoa', 'Canacona');
