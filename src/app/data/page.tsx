import type { Metadata } from "next";

import { JsonLd } from "#/components/json-ld";
import { DATASET, DATASET_COMPILED, figureOf, SOURCE_COUNT } from "#/data";
import { datasetStructuredData, seo } from "#/lib/site";

import { DataPage } from "./data-page";

export const metadata: Metadata = seo("data");

const Data = () => (
	<>
		<JsonLd
			data={datasetStructuredData({
				compiled: DATASET_COMPILED,
				documents: SOURCE_COUNT,
				records: DATASET.length,
			})}
		/>
		<DataPage
			compiled={DATASET_COMPILED}
			records={DATASET.map(figureOf)}
			sourceCount={SOURCE_COUNT}
		/>
	</>
);

export default Data;
