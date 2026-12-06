
## AWS Bitcoin mapping notes

The offline mapper in `data-sources/aws-bitcoin-mapper.mjs` supports the documented BTC `blocks` and `transactions` tables. It maps stable block/transaction identifiers, block location, timestamp, transaction index and input/output addresses into the canonical envelope. It deliberately omits values, fees and balances because the published AWS BTC transaction schema represents those as floating-point `double` fields; they must not be reinterpreted as exact satoshis.

The AWS sample schema reference is maintained in the AWS Solutions Library sample repository: https://github.com/aws-solutions-library-samples/guidance-for-digital-assets-on-aws/blob/main/analytics/schema.md and its Glue table definitions: https://github.com/aws-samples/chat-with-blockchain-data-with-amazon-bedrock/blob/main/lib/aws-public-blockchain.yaml. AWS describes the BTC/ETH data as experimental and not recommended for production use in its sample documentation. This mapper remains offline and does not imply permission to query, retain, publish, commercialise or redistribute the dataset.

