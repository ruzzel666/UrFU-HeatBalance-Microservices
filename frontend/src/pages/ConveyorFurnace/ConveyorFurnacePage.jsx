import GenericCalculatorPage from '../../components/CalculatorEngine/GenericCalculatorPage';
import { conveyorFurnaceSchema } from '../../schemas/conveyorFurnaceSchema';
import ConveyorResultsView from './ConveyorResultsView';
import './ConveyorFurnacePage.css';

export const defaultValues = conveyorFurnaceSchema.defaultValues;

export default function ConveyorFurnacePage() {
  return (
    <GenericCalculatorPage
      schema={conveyorFurnaceSchema}
      ResultsComponent={ConveyorResultsView}
    />
  );
}
