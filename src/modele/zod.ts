// Zod accélère ses contrôles en fabriquant du code à la volée, ce que la règle de sécurité (CSP) interdit : on s'en passe.
// À importer d'ici, jamais de 'zod', car ce réglage doit précéder le premier schéma.
import { z } from 'zod';

z.config({ jitless: true });

export { z };
