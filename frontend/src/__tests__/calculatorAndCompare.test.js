import { describe, it, expect } from 'vitest';
import { getProvenance } from '../utils/provenanceCatalog';
import { adaptFormToCommonInput } from '../workers/formToCommonAdapter';
import { calculateCommon, DryerUnitType } from '../workers/calculateCommon';
import { chamberFurnaceSchema as chamberSchema } from '../schemas/chamberFurnaceSchema';
import { drumDryerSchema as drumSchema } from '../schemas/drumDryerSchema';
import { conveyorFurnaceSchema as conveyorSchema } from '../schemas/conveyorFurnaceSchema';
import { electricFurnaceSchema as electricSchema } from '../schemas/electricFurnaceSchema';

describe('Furnace schemas, provenance, and live Web Worker adapter', () => {
  it('binds dryMaterialMass to mass dimension (not massFlow) in chamber and drum schemas', () => {
    const chamberMass = chamberSchema.tabs[0].fields.find((f) => f.name === 'dryMaterialMass');
    const drumMass = drumSchema.tabs[0].fields.find((f) => f.name === 'dryMaterialMass');
    expect(chamberMass.dimension).toBe('mass');
    expect(drumMass.dimension).toBe('mass');
  });

  it('aligns frontend schema min/max constraints with backend ranges', () => {
    const chamberAlpha = chamberSchema.tabs[1].fields.find((f) => f.name === 'airFlowCoefficient');
    const conveyorExhaust = conveyorSchema.tabs[2].fields.find((f) => f.name === 'exhaustGasTemp');
    const electricDryMass = electricSchema.tabs[0].fields.find((f) => f.name === 'dryMass');
    expect(chamberAlpha.min).toBe(0.5);
    expect(conveyorExhaust.max).toBe(1500);
    expect(electricDryMass.min).toBe(0.01);
  });

  it('resolves DrumDryer provenance to docs/models/drum.md instead of chamber.md', () => {
    const q1Drum = getProvenance('Q1', 'drum');
    expect(q1Drum).not.toBeNull();
    expect(q1Drum.sourceDoc).toBe('docs/models/drum.md');

    const q1pDrum = getProvenance('Q1p', 'drum');
    expect(q1pDrum).not.toBeNull();
    expect(q1pDrum.sourceDoc).toBe('docs/models/drum.md');
  });

  it('does not produce negative unaccounted energy imbalance on DrumDryer default values', () => {
    const common = adaptFormToCommonInput(DryerUnitType.DrumDryer, drumSchema.defaultValues);
    const res = calculateCommon(common);
    expect(res.unaccountedKJPerHour).toBeGreaterThanOrEqual(0);
    expect(res.notes).toBe('');
  });
});
