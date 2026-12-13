#!/bin/bash

# Convert snake_case to camelCase, replace "." with "_" 
to_camel_case() {
    value=$1
    IFS='_'
    read -ra parts <<< "$value"
    output=""
    for part in "${parts[@]}"; do
        # capitalize every word including the first one
        output+="$(tr '[:lower:]' '[:upper:]' <<< ${part:0:1})${part:1}"
    done
    output=${output//./_} # replace periods with underscores
    echo "$output"
}

# Convert any string to lowercase
to_lower_case() {
    echo $1 | tr '[:upper:]' '[:lower:]'
}

# Parse the YAML file
json=$(yq e -o=json ./scripts/enum/definition.yaml)

# Iterate over each enum definition
echo $json | jq -c '.enum[]' | while read -r enum; do
    name=$(echo $enum | jq -r '.name')
    type=$(echo $enum | jq -r '.type')
    values=$(echo $enum | jq -r '.values[]')

    # Generate the Go file
    file_name="./internal/constant/enum/$(to_lower_case $name).go"
    echo "package enum" > $file_name
    echo >> $file_name
    echo "type $name $type" >> $file_name
    echo >> $file_name
    echo "var (" >> $file_name
    i=1
    for value in $values; do
        camel_case_value=$(to_camel_case $value)
        actual_value=${value##*.}
        if [[ $type == "string" ]]; then
            echo -e "\t${name}${camel_case_value} ${name} = \"$actual_value\"" >> $file_name
        else
            echo -e "\t${name}${camel_case_value} ${name} = $i" >> $file_name
            ((i++))
        fi
    done
    echo ")" >> $file_name
    echo >> $file_name
    echo "var (" >> $file_name
    echo -e "\t_${name}Map = map[${name}]bool{" >> $file_name
    for value in $values; do
        camel_case_value=$(to_camel_case $value)
        echo -e "\t\t${name}${camel_case_value}: true," >> $file_name
    done
    echo -e "\t}" >> $file_name
    echo ")" >> $file_name
    echo >> $file_name
    echo "func (enum $name) IsValid() bool {" >> $file_name
    echo -e "\treturn _${name}Map[enum]" >> $file_name
    echo "}" >> $file_name
done