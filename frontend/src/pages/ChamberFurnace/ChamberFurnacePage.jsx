import GenericCalculatorPage from '../../components/CalculatorEngine/GenericCalculatorPage';
import { chamberFurnaceSchema } from '../../schemas/chamberFurnaceSchema';
import ResultsView from './ResultsView';
import './ChamberFurnacePage.css';

export const defaultValues = chamberFurnaceSchema.defaultValues;

export default function ChamberFurnacePage() {
  return (
    <GenericCalculatorPage
      schema={chamberFurnaceSchema}
      ResultsComponent={ResultsView}
    />
  );
}
