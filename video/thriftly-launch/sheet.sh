# sheet.sh NAME t1 t2 ...  : stills joined in one picture
K=$1; n=$2; shift 2; node $K/piece.mjs stills "$@" | grep -v jpg; a=(); for t in "$@"; do a+=(-i build/stills/landscape-$(printf %.2f $t).jpg); done
c=$#; f=""; for i in $(seq 0 $((c-1))); do f+="[$i:v]scale=800:-1[v$i];"; l+="[v$i]"; p+="$( [ $((i%2)) = 0 ] && echo 0 || echo 804)_$((i/2*454))|"; done
ffmpeg -v error -y "${a[@]}" -filter_complex "$f$l xstack=inputs=$c:layout=${p%|}:fill=red" build/$n.jpg
